import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

class ApiError implements Exception {
  final String message;
  final int status;
  final String? code;
  ApiError(this.message, this.status, [this.code]);

  bool get needsSignIn => status == 401;
  @override
  String toString() => message;
}

class TipPage {
  final List<Tip> tips;
  final Performance performance;
  final int open;
  final int closed;
  TipPage(this.tips, this.performance, this.open, this.closed);
}

class NotificationPage {
  final List<AppNotification> items;
  final int unread;
  NotificationPage(this.items, this.unread);
}

class InstrumentHit {
  final String id;
  final String symbol;
  final String name;
  final String label;
  InstrumentHit(this.id, this.symbol, this.name, this.label);

  factory InstrumentHit.fromJson(Map<String, dynamic> j) => InstrumentHit(
        j["id"] as String,
        j["symbol"] as String? ?? "",
        j["name"] as String? ?? "",
        j["label"] as String? ?? "",
      );
}

/// One client for the whole app. The session cookie is kept on the device and sent on every request.
class Api {
  Api._();
  static final Api i = Api._();

  static const base = String.fromEnvironment("INSTOX_API", defaultValue: "https://instox-7sqv9m.freebuff.site");

  String? _cookie;
  Me? cachedMe;

  bool get signedIn => _cookie != null;

  Future<void> loadSession() async {
    final prefs = await SharedPreferences.getInstance();
    _cookie = prefs.getString("instox.session");
  }

  Future<void> _keepCookie(http.Response res) async {
    final raw = res.headers["set-cookie"];
    if (raw == null || raw.isEmpty) return;
    final value = raw.split(";").first.trim();
    if (value.isEmpty) return;
    _cookie = value;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString("instox.session", value);
  }

  Future<Map<String, dynamic>> _send(String method, String path, {Map<String, dynamic>? body}) async {
    final uri = Uri.parse("$base/api/v1/$path");
    final req = http.Request(method, uri);
    req.headers["accept"] = "application/json";
    if (body != null) req.headers["content-type"] = "application/json";
    if (_cookie != null) req.headers["cookie"] = _cookie!;
    if (body != null) req.body = jsonEncode(body);
    http.Response res;
    try {
      res = await http.Response.fromStream(await req.send().timeout(const Duration(seconds: 25)));
    } catch (_) {
      throw ApiError("Cannot reach INSTOX. Check your connection and try again.", 0);
    }
    await _keepCookie(res);
    Map<String, dynamic> json;
    try {
      json = jsonDecode(res.body) as Map<String, dynamic>;
    } catch (_) {
      throw ApiError("The server sent an unreadable reply.", res.statusCode);
    }
    if (res.statusCode >= 400) {
      final err = json["error"] as Map<String, dynamic>?;
      throw ApiError(err?["message"] as String? ?? "Request failed.", res.statusCode, err?["code"] as String?);
    }
    return (json["data"] as Map<String, dynamic>?) ?? const {};
  }

  Future<Map<String, dynamic>> get(String path) => _send("GET", path);
  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) => _send("POST", path, body: body ?? const {});
  Future<Map<String, dynamic>> patch(String path, [Map<String, dynamic>? body]) => _send("PATCH", path, body: body ?? const {});
  Future<Map<String, dynamic>> delete(String path, [Map<String, dynamic>? body]) => _send("DELETE", path, body: body ?? const {});

  Future<Map<String, dynamic>> requestOtp(String mobile) => post("auth/otp/request", {"mobile": mobile});

  Future<void> verifyOtp(String challengeId, String code) => post("auth/otp/verify", {"challengeId": challengeId, "code": code});

  Future<Me> demo(String mobile) async {
    final data = await post("auth/demo", {"mobile": mobile});
    final me = await loadMe();
    return me ?? Me.fromJson({"id": data["user"]?["id"] ?? "", "name": data["user"]?["name"] ?? "Member"});
  }

  Future<Me?> loadMe() async {
    try {
      final data = await get("me");
      cachedMe = Me.fromJson(data);
      return cachedMe;
    } on ApiError catch (e) {
      if (e.needsSignIn) {
        await signOut();
        return null;
      }
      rethrow;
    }
  }

  Future<void> signOut() async {
    cachedMe = null;
    _cookie = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove("instox.session");
    try {
      await post("auth/logout");
    } catch (_) {
      // The local session is already gone; a failed logout call must not block the user.
    }
  }

  Future<List<IndexQuote>> overview() async {
    final data = await get("market/overview");
    final rows = (data["indices"] as List?) ?? const [];
    return rows.map((e) => IndexQuote.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<List<PulseRow>> signals() async {
    final data = await get("signals");
    final rows = (data["rows"] as List?) ?? const [];
    return rows.map((e) => PulseRow.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<TipPage> tips({String view = "all", String status = "open", String q = "", int limit = 50}) async {
    final query = <String, String>{"view": view, "status": status, "limit": "$limit"};
    if (q.trim().isNotEmpty) query["q"] = q.trim();
    final data = await get("tips?${Uri(queryParameters: query).query}");
    final rows = (data["tips"] as List?) ?? const [];
    return TipPage(
      rows.map((e) => Tip.fromJson(e as Map<String, dynamic>)).toList(),
      Performance.fromJson((data["performance"] as Map<String, dynamic>?) ?? const {}),
      (data["counts"] as Map?)?["open"] as int? ?? 0,
      (data["counts"] as Map?)?["closed"] as int? ?? 0,
    );
  }

  Future<Tip> tip(String id) async => Tip.fromJson(await get("tips/$id"));

  Future<NotificationPage> notifications() async {
    final data = await get("notifications");
    final rows = (data["items"] as List?) ?? const [];
    return NotificationPage(
      rows.map((e) => AppNotification.fromJson(e as Map<String, dynamic>)).toList(),
      (data["unread"] as num?)?.toInt() ?? 0,
    );
  }

  Future<void> markRead(List<String> ids) async {
    if (ids.isEmpty) return;
    await post("notifications/read", {"ids": ids});
  }

  Future<List<PriceAlert>> alerts() async {
    final data = await get("alerts");
    final rows = (data["alerts"] as List?) ?? const [];
    return rows.map((e) => PriceAlert.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<PriceAlert> addAlert({required String instrumentId, required String condition, required double price}) async {
    final data = await post("alerts", {"instrumentId": instrumentId, "condition": condition, "price": price});
    return PriceAlert.fromJson(data);
  }

  Future<void> deleteAlert(String id) => delete("alerts/$id");

  Future<void> setAlertEnabled(String id, bool enabled) => patch("alerts/$id", {"enabled": enabled});

  /// Tells the server about this install so the Owner can see devices in Admin → Integrations.
  Future<void> registerDevice({required String installId, required String platform, required String appVersion, String? pushToken}) async {
    await post("devices", {
      "installId": installId,
      "platform": platform,
      "appVersion": appVersion,
      if (pushToken != null) "pushToken": pushToken,
    });
  }

  Future<void> removeDevice(String installId) async {
    try {
      await delete("devices", {"installId": installId});
    } catch (_) {
      // Signing out must work even if the device cleanup call fails.
    }
  }

  Future<List<InstrumentHit>> searchInstruments(String q) async {
    final data = await get("instruments?${Uri(queryParameters: {"q": q}).query}");
    final rows = (data["instruments"] as List?) ?? const [];
    return rows.map((e) => InstrumentHit.fromJson(e as Map<String, dynamic>)).toList();
  }
}
