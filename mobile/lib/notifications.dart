import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart' show debugPrint, kIsWeb;
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:workmanager/workmanager.dart';

import 'api.dart';
import 'models.dart';

const _pollTask = "instox.notifications.poll";
const _channelId = "instox_research";

/// Local notifications and the background poll that feeds them.
///
/// No push service is needed: the phone asks the API for new items every 15 minutes in the
/// background, and once a minute while the app is open. A key set by the Owner on the server
/// is used by the server only, never stored on the phone.
class NotificationService {
  NotificationService._();
  static final NotificationService i = NotificationService._();

  final _plugin = FlutterLocalNotificationsPlugin();
  Timer? _timer;
  bool _ready = false;

  Future<void> init() async {
    if (kIsWeb || _ready) return;
    try {
      const android = AndroidInitializationSettings("@mipmap/ic_launcher");
      const ios = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      await _plugin.initialize(settings: const InitializationSettings(android: android, iOS: ios));
      final androidImpl = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
      await androidImpl?.createNotificationChannel(const AndroidNotificationChannel(
        _channelId,
        "Research alerts",
        description: "New ideas, target hits and price alerts from INSTOX.",
        importance: Importance.high,
      ));
      _ready = true;
    } catch (e) {
      debugPrint("Notification setup skipped: $e");
    }
  }

  Future<bool> requestPermission() async {
    if (kIsWeb) return false;
    await init();
    try {
      final android = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
      final granted = await android?.requestNotificationsPermission();
      final ios = _plugin.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>();
      final iosOk = await ios?.requestPermissions(alert: true, badge: true, sound: true);
      return granted ?? iosOk ?? true;
    } catch (_) {
      return false;
    }
  }

  Future<void> registerBackgroundPoll() async {
    if (kIsWeb) return;
    try {
      await Workmanager().initialize(notificationCallback);
      await Workmanager().registerPeriodicTask(
        "instox-notifications",
        _pollTask,
        frequency: const Duration(minutes: 15),
        constraints: Constraints(networkType: NetworkType.connected),
        existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
      );
    } catch (e) {
      debugPrint("Background poll skipped: $e");
    }
  }

  /// Poll every minute while the app is in the foreground.
  void startForegroundPoll(Future<void> Function() onNew) {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(minutes: 1), (_) async {
      try {
        await poll(show: true);
        await onNew();
      } catch (_) {
        // A failed poll must not stop the timer.
      }
    });
  }

  void stopForegroundPoll() {
    _timer?.cancel();
    _timer = null;
  }

  /// Fetch the feed and raise one local notification per new item the user asked for.
  Future<int> poll({bool show = true}) async {
    final prefs = await SharedPreferences.getInstance();
    if (!(prefs.getBool("notify.enabled") ?? true)) return 0;
    final page = await Api.i.notifications();
    final seen = (prefs.getStringList("notify.seen") ?? const <String>[]).toSet();
    final fresh = page.items.where((n) => !n.read && !seen.contains(n.id)).toList();
    var shown = 0;
    for (final item in fresh) {
      seen.add(item.id);
      if (show && _wanted(prefs, item)) {
        await _show(item);
        shown++;
      }
    }
    await prefs.setStringList("notify.seen", seen.toList().length > 400 ? seen.toList().sublist(seen.length - 400) : seen.toList());
    return shown;
  }

  bool _wanted(SharedPreferences prefs, AppNotification n) {
    final key = switch (n.kind) {
      "alert" => "notify.priceAlerts",
      "target" => "notify.targets",
      "stop" => "notify.stops",
      _ => "notify.ideas",
    };
    if (!(prefs.getBool(key) ?? true)) return false;
    final start = prefs.getInt("notify.quietStart");
    final end = prefs.getInt("notify.quietEnd");
    if (start != null && end != null && start != end) {
      final h = DateTime.now().hour;
      final quiet = start < end ? (h >= start && h < end) : (h >= start || h < end);
      if (quiet) return false;
    }
    return true;
  }

  Future<void> _show(AppNotification n) async {
    if (!_ready) return;
    try {
      await _plugin.show(
        id: n.id.hashCode & 0x7fffffff,
        title: n.title,
        body: n.body,
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            _channelId,
            "Research alerts",
            channelDescription: "New ideas, target hits and price alerts from INSTOX.",
            importance: Importance.high,
            priority: Priority.high,
            icon: "@mipmap/ic_launcher",
          ),
          iOS: DarwinNotificationDetails(presentAlert: true, presentSound: true),
        ),
      );
    } catch (e) {
      debugPrint("Notification show failed: $e");
    }
  }
}

/// Entry point for the background worker. It runs in its own isolate, so it builds its own request.
@pragma("vm:entry-point")
void notificationCallback() {
  Workmanager().executeTask((task, inputData) async {
    if (task != _pollTask) return true;
    try {
      if (kIsWeb) return true;
      final prefs = await SharedPreferences.getInstance();
      final cookie = prefs.getString("instox.session");
      if (cookie == null || cookie.isEmpty) return true;
      if (!(prefs.getBool("notify.enabled") ?? true)) return true;
      final res = await http
          .get(Uri.parse("${Api.base}/api/v1/notifications"), headers: {"cookie": cookie, "accept": "application/json"})
          .timeout(const Duration(seconds: 20));
      if (res.statusCode != 200) return true;
      final json = jsonDecode(res.body) as Map<String, dynamic>;
      final rows = ((json["data"] as Map?)?["items"] as List?) ?? const [];
      final items = rows.map((e) => AppNotification.fromJson(e as Map<String, dynamic>)).where((n) => !n.read).toList();
      final seen = (prefs.getStringList("notify.seen") ?? const <String>[]).toSet();
      final service = NotificationService.i;
      await service.init();
      for (final item in items.where((n) => !seen.contains(n.id))) {
        seen.add(item.id);
        await service._show(item);
      }
      await prefs.setStringList("notify.seen", seen.toList());
    } catch (_) {
      // Return true so the periodic task is not retried in a loop.
    }
    return true;
  });
}
