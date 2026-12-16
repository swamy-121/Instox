/// Data types returned by the INSTOX API. Every value comes from the live server; nothing is mocked in the app.
class Contract {
  final String? id;
  final String? displaySymbol;
  final String? venue;
  final String? underlying;
  final String? instrumentType;
  final String? expiry;
  final double? strike;
  final String? right;
  final int? lotSize;
  final String? quoteUnit;
  final String? currency;
  final double? tickSize;

  Contract({
    this.id,
    this.displaySymbol,
    this.venue,
    this.underlying,
    this.instrumentType,
    this.expiry,
    this.strike,
    this.right,
    this.lotSize,
    this.quoteUnit,
    this.currency,
    this.tickSize,
  });

  factory Contract.fromJson(Map<String, dynamic> j) => Contract(
        id: j["id"] as String?,
        displaySymbol: j["displaySymbol"] as String?,
        venue: j["venue"] as String?,
        underlying: j["underlyingSymbol"] as String?,
        instrumentType: j["instrumentType"] as String?,
        expiry: j["expiry"] as String?,
        strike: (j["strike"] as num?)?.toDouble(),
        right: j["right"] as String?,
        lotSize: (j["lotSize"] as num?)?.toInt(),
        quoteUnit: j["quoteUnit"] as String?,
        currency: j["currency"] as String?,
        tickSize: (j["tickSize"] as num?)?.toDouble(),
      );

  /// "NSE · option · BANKNIFTY · 17 Dec · 53300 PE"
  String get line {
    final bits = <String>[];
    if (venue != null && venue!.isNotEmpty) bits.add(venue!);
    if (instrumentType != null) bits.add(instrumentType!);
    if (underlying != null && underlying!.isNotEmpty) bits.add(underlying!);
    if (expiry != null) bits.add(expiry!);
    if (strike != null) bits.add("${strike!.toStringAsFixed(0)}${right ?? ""}");
    return bits.join(" · ");
  }

  bool get isDerivative => instrumentType == "future" || instrumentType == "option";
}

class Tip {
  final String id;
  final String instrumentId;
  final String symbol;
  final String name;
  final Contract? contract;
  final String trackingMode;
  final String? publisherName;
  final String category;
  final String side;
  final String status;
  final String visibility;
  final bool locked;
  final double? entryMin;
  final double? entryMax;
  final double? sl;
  final List<double> targets;
  final String? rationale;
  final double? ltp;
  final String? priceSource;
  final String? publishedAt;
  final String? expiresAt;
  final String? priceBasis;
  final int? version;
  final List<TipEvent> events;
  final TipEvent? lastEvent;

  Tip({
    required this.id,
    required this.instrumentId,
    required this.symbol,
    required this.name,
    this.contract,
    this.trackingMode = "manual",
    this.publisherName,
    required this.category,
    required this.side,
    required this.status,
    required this.visibility,
    required this.locked,
    this.entryMin,
    this.entryMax,
    this.sl,
    this.targets = const [],
    this.rationale,
    this.ltp,
    this.priceSource,
    this.publishedAt,
    this.expiresAt,
    this.priceBasis,
    this.version,
    this.events = const [],
    this.lastEvent,
  });

  factory Tip.fromJson(Map<String, dynamic> j) => Tip(
        id: j["id"] as String,
        instrumentId: j["instrumentId"] as String? ?? "",
        symbol: j["symbol"] as String? ?? "—",
        name: j["name"] as String? ?? "",
        contract: j["contract"] == null ? null : Contract.fromJson(j["contract"] as Map<String, dynamic>),
        trackingMode: j["trackingMode"] as String? ?? "manual",
        publisherName: j["publisherName"] as String?,
        category: j["category"] as String? ?? "Swing",
        side: j["side"] as String? ?? "BUY",
        status: j["status"] as String? ?? "DRAFT",
        visibility: j["visibility"] as String? ?? "free",
        locked: j["locked"] == true,
        entryMin: (j["entryMin"] as num?)?.toDouble(),
        entryMax: (j["entryMax"] as num?)?.toDouble(),
        sl: (j["sl"] as num?)?.toDouble(),
        targets: (j["targets"] as List?)?.map((e) => (e as num).toDouble()).toList() ?? const [],
        rationale: j["rationale"] as String?,
        ltp: (j["ltp"] as num?)?.toDouble(),
        priceSource: j["priceSource"] as String?,
        publishedAt: j["publishedAt"] as String?,
        expiresAt: j["expiresAt"] as String?,
        priceBasis: j["priceBasis"] as String?,
        version: (j["version"] as num?)?.toInt(),
        events: (j["events"] as List?)?.map((e) => TipEvent.fromJson(e as Map<String, dynamic>)).toList() ?? const [],
        lastEvent: j["lastEvent"] == null ? null : TipEvent.fromJson(j["lastEvent"] as Map<String, dynamic>),
      );

  bool get isPremium => visibility == "premium";
  bool get isOpen => const ["PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2"].contains(status);
  bool get isClosed => const ["TARGET_3", "STOPPED", "EXPIRED"].contains(status);

  String get statusLabel {
    switch (status) {
      case "PUBLISHED_WAIT_ENTRY":
        return "Waiting for entry";
      case "ACTIVE":
        return "Active";
      case "TARGET_1":
        return "Target 1 hit";
      case "TARGET_2":
        return "Target 2 hit";
      case "TARGET_3":
        return "Target 3 hit";
      case "STOPPED":
        return "Stopped";
      case "EXPIRED":
        return "Closed";
      default:
        return status;
    }
  }

  String get trackingLabel => trackingMode == "auto" ? "Automatic tracking" : "Manual tracking";
}

class TipEvent {
  final String id;
  final String type;
  final String at;
  final String? note;
  final double? price;

  TipEvent({required this.id, required this.type, required this.at, this.note, this.price});

  factory TipEvent.fromJson(Map<String, dynamic> j) => TipEvent(
        id: j["id"] as String? ?? "",
        type: j["type"] as String? ?? "",
        at: j["at"] as String? ?? "",
        note: j["note"] as String?,
        price: (j["price"] as num?)?.toDouble(),
      );

  String get label {
    switch (type) {
      case "PUBLISHED":
        return "Published";
      case "ENTRY":
        return "Entry reached";
      case "T1":
        return "Target 1 hit";
      case "T2":
        return "Target 2 hit";
      case "T3":
        return "Target 3 hit";
      case "SL":
        return "Stop hit";
      case "EXPIRED":
        return "Closed at expiry";
      case "CORRECTION":
        return "Corrected";
      case "EDITED":
        return "Edited";
      default:
        return type;
    }
  }
}

class AppNotification {
  final String id;
  final String kind;
  final String title;
  final String body;
  final String at;
  final String? tipId;
  final bool locked;
  final bool read;

  AppNotification({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.at,
    this.tipId,
    this.locked = false,
    this.read = false,
  });

  factory AppNotification.fromJson(Map<String, dynamic> j) => AppNotification(
        id: j["id"] as String,
        kind: j["kind"] as String? ?? "idea",
        title: j["title"] as String? ?? "",
        body: j["body"] as String? ?? "",
        at: j["at"] as String? ?? "",
        tipId: j["tipId"] as String?,
        locked: j["locked"] == true,
        read: j["read"] == true,
      );
}

class Me {
  final String id;
  final String name;
  final String mobile;
  final String? email;
  final String role;
  final String plan;
  final bool premium;
  final String? subscriptionEnd;
  final Map<String, dynamic> entitlement;

  Me({
    required this.id,
    required this.name,
    required this.mobile,
    this.email,
    required this.role,
    required this.plan,
    required this.premium,
    this.subscriptionEnd,
    this.entitlement = const {},
  });

  factory Me.fromJson(Map<String, dynamic> j) => Me(
        id: j["id"] as String,
        name: j["name"] as String? ?? "Member",
        mobile: j["mobile"] as String? ?? "",
        email: j["email"] as String?,
        role: j["role"] as String? ?? "user",
        plan: j["plan"] as String? ?? "Free",
        premium: (j["entitlement"] as Map?)?["premium"] == true,
        subscriptionEnd: j["subscriptionEnd"] as String?,
        entitlement: (j["entitlement"] as Map?)?.cast<String, dynamic>() ?? const {},
      );
}

class IndexQuote {
  final String symbol;
  final String name;
  final double ltp;
  final double changePct;

  IndexQuote({required this.symbol, required this.name, required this.ltp, required this.changePct});

  factory IndexQuote.fromJson(Map<String, dynamic> j) => IndexQuote(
        symbol: j["symbol"] as String? ?? "",
        name: j["name"] as String? ?? "",
        ltp: (j["ltp"] as num?)?.toDouble() ?? 0,
        changePct: (j["changePct"] as num?)?.toDouble() ?? 0,
      );
}

class PulseRule {
  final String label;
  final String detail;
  final bool passed;

  PulseRule({required this.label, required this.detail, required this.passed});

  factory PulseRule.fromJson(Map<String, dynamic> j) => PulseRule(
        label: j["label"] as String? ?? "",
        detail: j["detail"] as String? ?? "",
        passed: j["passed"] == true,
      );
}

class PulseRow {
  final String id;
  final String instrumentId;
  final String symbol;
  final String name;
  final String sector;
  final String direction;
  final double ltp;
  final double changePct;
  final double rsi14;
  final double ema20;
  final double ema50;
  final double cprLower;
  final double cprUpper;
  final int score;
  final List<PulseRule> rules;
  final String? asOf;
  final String strategyVersion;

  PulseRow({
    this.id = "",
    this.instrumentId = "",
    required this.symbol,
    required this.name,
    this.sector = "",
    required this.direction,
    required this.ltp,
    required this.changePct,
    this.rsi14 = 0,
    this.ema20 = 0,
    this.ema50 = 0,
    this.cprLower = 0,
    this.cprUpper = 0,
    this.score = 0,
    this.rules = const [],
    this.asOf,
    this.strategyVersion = "pulse-v1.0",
  });

  factory PulseRow.fromJson(Map<String, dynamic> j) => PulseRow(
        id: j["id"] as String? ?? "",
        instrumentId: j["instrumentId"] as String? ?? "",
        symbol: j["symbol"] as String? ?? "",
        name: j["name"] as String? ?? "",
        sector: j["sector"] as String? ?? "",
        direction: j["direction"] as String? ?? "NO_SIGNAL",
        ltp: ((j["ltp"] ?? j["close"]) as num?)?.toDouble() ?? 0,
        changePct: (j["changePct"] as num?)?.toDouble() ?? 0,
        rsi14: (j["rsi14"] as num?)?.toDouble() ?? 0,
        ema20: (j["ema20"] as num?)?.toDouble() ?? 0,
        ema50: (j["ema50"] as num?)?.toDouble() ?? 0,
        cprLower: (j["cprLower"] as num?)?.toDouble() ?? 0,
        cprUpper: (j["cprUpper"] as num?)?.toDouble() ?? 0,
        score: (j["score"] as num?)?.toInt() ?? 0,
        rules: (j["rules"] as List?)?.map((e) => PulseRule.fromJson(e as Map<String, dynamic>)).toList() ?? const [],
        asOf: j["asOf"] as String?,
        strategyVersion: j["strategyVersion"] as String? ?? "pulse-v1.0",
      );

  int get passedCount => rules.where((r) => r.passed).length;
}

class Performance {
  final int total;
  final int hit;
  final int stopped;
  final int expired;
  final int active;
  final double? winRate;
  final int manualTotal;
  final int autoTotal;

  Performance({
    required this.total,
    required this.hit,
    required this.stopped,
    required this.expired,
    required this.active,
    this.winRate,
    this.manualTotal = 0,
    this.autoTotal = 0,
  });

  factory Performance.fromJson(Map<String, dynamic> j) => Performance(
        total: (j["total"] as num?)?.toInt() ?? 0,
        hit: (j["hit"] as num?)?.toInt() ?? 0,
        stopped: (j["stopped"] as num?)?.toInt() ?? 0,
        expired: (j["expired"] as num?)?.toInt() ?? 0,
        active: (j["active"] as num?)?.toInt() ?? 0,
        winRate: (j["winRate"] as num?)?.toDouble(),
        manualTotal: (j["manualTotal"] as num?)?.toInt() ?? 0,
        autoTotal: (j["autoTotal"] as num?)?.toInt() ?? 0,
      );
}

class PriceAlert {
  final String id;
  final String instrumentId;
  final String symbol;
  final String condition;
  final double price;
  final bool enabled;
  final double? ltp;
  final double? changePct;
  final String? triggeredAt;
  final double? triggeredPrice;

  PriceAlert({
    required this.id,
    required this.instrumentId,
    required this.symbol,
    required this.condition,
    required this.price,
    required this.enabled,
    this.ltp,
    this.changePct,
    this.triggeredAt,
    this.triggeredPrice,
  });

  bool get triggered => triggeredAt != null;
  bool get watching => enabled && !triggered;
  String get statusLabel => triggered ? "Hit · closed" : enabled ? "Watching" : "Paused";

  factory PriceAlert.fromJson(Map<String, dynamic> j) => PriceAlert(
        id: j["id"] as String,
        instrumentId: j["instrumentId"] as String? ?? "",
        symbol: j["symbol"] as String? ?? "",
        condition: j["condition"] as String? ?? "above",
        price: (j["price"] as num?)?.toDouble() ?? 0,
        enabled: j["enabled"] != false,
        ltp: (j["ltp"] as num?)?.toDouble(),
        changePct: (j["changePct"] as num?)?.toDouble(),
        triggeredAt: j["triggeredAt"] as String?,
        triggeredPrice: (j["triggeredPrice"] as num?)?.toDouble(),
      );
}

class MarketOverview {
  final List<IndexQuote> indices;
  final String mode;
  final String status;
  final String asOf;

  MarketOverview({required this.indices, required this.mode, required this.status, required this.asOf});

  bool get live => mode == "LIVE";

  factory MarketOverview.fromJson(Map<String, dynamic> j) => MarketOverview(
        indices: ((j["indices"] as List?) ?? const [])
            .map((e) => IndexQuote.fromJson(e as Map<String, dynamic>))
            .toList(),
        mode: j["mode"] as String? ?? "FIXTURE",
        status: j["status"] as String? ?? "",
        asOf: j["asOf"] as String? ?? "",
      );
}


class SignalsPage {
  final List<PulseRow> rows;
  final String mode;

  SignalsPage({required this.rows, required this.mode});

  bool get live => mode == "LIVE";

  factory SignalsPage.fromJson(Map<String, dynamic> j) => SignalsPage(
        rows: ((j["rows"] as List?) ?? const [])
            .map((e) => PulseRow.fromJson(e as Map<String, dynamic>))
            .toList(),
        mode: j["mode"] as String? ?? "FIXTURE",
      );
}
