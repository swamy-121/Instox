import 'dart:math';

import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb;
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api.dart';
import '../models.dart';
import '../notifications.dart';
import '../theme.dart';
import 'alerts.dart';
import 'home.dart';
import 'idea_detail.dart';
import 'profile.dart';
import 'pulse.dart';
import 'research.dart';

class Shell extends StatefulWidget {
  final Me me;
  final Future<void> Function() onSignOut;
  const Shell({super.key, required this.me, required this.onSignOut});

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> with WidgetsBindingObserver {
  int _index = 0;
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _registerDevice();
    _startNotifications();
    _refreshUnread();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    NotificationService.i.stopForegroundPoll();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _refreshUnread();
      NotificationService.i.startForegroundPoll(_refreshUnread);
    }
  }

  /// Registers this phone once per install. The server shows it under Admin → Integrations, Devices & app push.
  Future<void> _registerDevice() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      var installId = prefs.getString("instox.installId");
      if (installId == null || installId.length < 8) {
        final rand = Random.secure();
        installId = List.generate(16, (_) => rand.nextInt(16).toRadixString(16)).join();
        await prefs.setString("instox.installId", installId);
      }
      final platform = kIsWeb ? "web" : defaultTargetPlatform.name;
      await Api.i.registerDevice(installId: installId, platform: platform, appVersion: "1.0.2");
    } catch (_) {
      // A failed registration must not stop sign-in.
    }
  }

  Future<void> _startNotifications() async {
    await NotificationService.i.init();
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getBool("notify.enabled") ?? true) {
      NotificationService.i.startForegroundPoll(_refreshUnread);
      await NotificationService.i.registerBackgroundPoll();
      if (!(prefs.getBool("notify.asked") ?? false)) {
        final granted = await NotificationService.i.requestPermission();
        await prefs.setBool("notify.asked", true);
        if (!granted) await prefs.setBool("notify.enabled", false);
      }
    }
  }

  Future<void> _refreshUnread() async {
    try {
      final page = await Api.i.notifications();
      if (!mounted) return;
      setState(() => _unread = page.unread);
    } on ApiError catch (e) {
      if (e.needsSignIn) await widget.onSignOut();
    }
  }

  void _openTip(Tip tip) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => IdeaDetailScreen(id: tip.id, seed: tip)));
  }

  void _openTipById(String id) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => IdeaDetailScreen(id: id)));
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomeScreen(
        me: widget.me,
        unread: _unread,
        onOpenPulse: () => setState(() => _index = 1),
        onOpenResearch: () => setState(() => _index = 2),
        onOpenTip: _openTip,
      ),
      const PulseScreen(),
      ResearchScreen(onOpenTip: _openTip),
      AlertsScreen(onOpenTip: _openTipById, onUnreadChanged: _refreshUnread),
      ProfileScreen(me: widget.me, onSignOut: widget.onSignOut),
    ];
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: IndexedStack(index: _index, children: pages),
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: Inx.line))),
        child: BottomNavigationBar(
          currentIndex: _index,
          onTap: (i) {
            setState(() => _index = i);
            if (i == 3) _refreshUnread();
          },
          items: [
            const BottomNavigationBarItem(icon: Icon(Icons.insights_rounded, size: 21), label: "Home"),
            const BottomNavigationBarItem(icon: Icon(Icons.radar_rounded, size: 21), label: "Pulse"),
            const BottomNavigationBarItem(icon: Icon(Icons.article_outlined, size: 21), label: "Research"),
            BottomNavigationBarItem(
              icon: Badge(
                isLabelVisible: _unread > 0,
                backgroundColor: Inx.amber,
                textColor: Colors.white,
                label: Text(_unread > 9 ? "9+" : "$_unread"),
                child: const Icon(Icons.notifications_none_rounded, size: 21),
              ),
              label: "Alerts",
            ),
            const BottomNavigationBarItem(icon: Icon(Icons.person_outline_rounded, size: 21), label: "Account"),
          ],
        ),
      ),
    );
  }
}
