import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class AlertsScreen extends StatefulWidget {
  final void Function(String tipId) onOpenTip;
  final VoidCallback onUnreadChanged;
  const AlertsScreen({super.key, required this.onOpenTip, required this.onUnreadChanged});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  int _tab = 0;
  List<AppNotification> _items = const [];
  int _unread = 0;
  List<PriceAlert> _alerts = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([Api.i.notifications(), Api.i.alerts()]);
      if (!mounted) return;
      final page = results[0] as NotificationPage;
      setState(() {
        _items = page.items;
        _unread = page.unread;
        _alerts = results[1] as List<PriceAlert>;
        _loading = false;
      });
      widget.onUnreadChanged();
    } on ApiError catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _markAll() async {
    final ids = _items.where((i) => !i.read).map((i) => i.id).toList();
    if (ids.isEmpty) return;
    await Api.i.markRead(ids);
    await _load();
  }

  Future<void> _deleteAlert(PriceAlert a) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: Inx.surface,
        title: const Text("Delete this alert?"),
        content: Text("${a.symbol} ${a.condition} ${money(a.price)} will stop watching."),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text("Keep")),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text("Delete")),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await Api.i.deleteAlert(a.id);
      await _load();
    } on ApiError catch (e) {
      if (!mounted) return;
      toast(context, e.message);
    }
  }

  Future<void> _newAlert() async {
    final created = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Inx.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (_) => const _NewAlertSheet(),
    );
    if (created == true) await _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: _tab == 1
          ? FloatingActionButton.extended(
              onPressed: _newAlert,
              backgroundColor: Inx.green,
              foregroundColor: const Color(0xFF04150C),
              icon: const Icon(Icons.add_alert_rounded, size: 20),
              label: const Text("New alert", style: TextStyle(fontWeight: FontWeight.w800)),
            )
          : null,
      body: RefreshIndicator(
        color: Inx.green,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
          children: [
            Row(
              children: [
                Text("Alerts", style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(width: 8),
                if (_unread > 0) Pill("$_unread new", color: Inx.amber),
                const Spacer(),
                if (_tab == 0 && _unread > 0) TextButton(onPressed: _markAll, child: const Text("Mark all read")),
              ],
            ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(color: Inx.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: Inx.line)),
              child: Row(
                children: [
                  _seg("Feed", 0),
                  _seg("Price alerts (${_alerts.length})", 1),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_loading)
              const Padding(padding: EdgeInsets.only(top: 30), child: Loading())
            else if (_error != null)
              ErrorState(message: _error!, onRetry: _load)
            else if (_tab == 0)
              _feed()
            else
              _priceAlerts(),
          ],
        ),
      ),
    );
  }

  Widget _seg(String label, int index) {
    final active = _tab == index;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _tab = index),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: active ? Inx.surface2 : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: active ? Inx.line : Colors.transparent),
          ),
          alignment: Alignment.center,
          child: Text(label, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: active ? Inx.text : Inx.muted)),
        ),
      ),
    );
  }

  Widget _feed() {
    if (_items.isEmpty) {
      return const EmptyState(
        icon: Icons.notifications_none_rounded,
        title: "No alerts yet",
        body: "New ideas, target hits, stop hits and price alerts appear here.",
      );
    }
    return Column(
      children: _items.map((n) {
        final (icon, color) = switch (n.kind) {
          "target" => (Icons.flag_rounded, Inx.green),
          "stop" => (Icons.shield_outlined, Inx.red),
          "closed" => (Icons.event_busy_rounded, Inx.muted),
          "alert" => (Icons.notifications_active_rounded, Inx.amber),
          _ => (Icons.article_rounded, Inx.blue),
        };
        return Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: InxCard(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
            color: n.read ? Inx.surface : Inx.surface2,
            onTap: n.tipId == null
                ? null
                : () {
                    Api.i.markRead([n.id]);
                    widget.onOpenTip(n.tipId!);
                  },
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(color: color.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(10)),
                  child: Icon(icon, size: 17, color: color),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5))),
                          Text(timeAgo(n.at), style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                          if (!n.read) ...[
                            const SizedBox(width: 6),
                            Container(width: 7, height: 7, decoration: const BoxDecoration(color: Inx.green, shape: BoxShape.circle)),
                          ],
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(n.body, style: const TextStyle(fontSize: 12, color: Inx.muted)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _priceAlerts() {
    if (_alerts.isEmpty) {
      return const EmptyState(
        icon: Icons.add_alert_outlined,
        title: "No price alerts",
        body: "Add an alert on a contract. The phone checks it in the background and tells you when the price crosses your level.",
      );
    }
    return Column(
      children: _alerts.map((a) {
        return Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: InxCard(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(a.symbol, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                          const SizedBox(width: 6),
                          Pill(a.condition == "above" ? "Above" : "Below", color: a.condition == "above" ? Inx.green : Inx.red),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text("${a.instrumentId} · target ${money(a.price)}${a.ltp == null ? "" : " · now ${money(a.ltp)}"}", style: const TextStyle(fontSize: 11.5, color: Inx.muted)),
                    ],
                  ),
                ),
                Switch(
                  value: a.enabled,
                  activeThumbColor: Inx.green,
                  onChanged: (v) async {
                    try {
                      await Api.i.setAlertEnabled(a.id, v);
                      await _load();
                    } on ApiError catch (e) {
                      if (!mounted) return;
                      toast(context, e.message);
                    }
                  },
                ),
                IconButton(
                  onPressed: () => _deleteAlert(a),
                  icon: const Icon(Icons.delete_outline_rounded, size: 20, color: Inx.muted),
                  tooltip: "Delete alert",
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }
}

class _NewAlertSheet extends StatefulWidget {
  const _NewAlertSheet();

  @override
  State<_NewAlertSheet> createState() => _NewAlertSheetState();
}

class _NewAlertSheetState extends State<_NewAlertSheet> {
  final _search = TextEditingController();
  final _price = TextEditingController();
  Timer? _debounce;
  List<InstrumentHit> _hits = const [];
  InstrumentHit? _picked;
  String _condition = "above";
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _run("NIFTY");
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _price.dispose();
    super.dispose();
  }

  Future<void> _run(String q) async {
    try {
      final rows = await Api.i.searchInstruments(q);
      if (!mounted) return;
      setState(() {
        _hits = rows;
        _picked ??= rows.isEmpty ? null : rows.first;
      });
    } on ApiError catch (e) {
      if (!mounted) return;
      setState(() => _error = e.message);
    }
  }

  Future<void> _save() async {
    final picked = _picked;
    final price = double.tryParse(_price.text.trim());
    if (picked == null) {
      setState(() => _error = "Choose a contract.");
      return;
    }
    if (price == null || price <= 0) {
      setState(() => _error = "Enter a price above zero.");
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await Api.i.addAlert(instrumentId: picked.id, condition: _condition, price: price);
      if (!mounted) return;
      Navigator.pop(context, true);
    } on ApiError catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _busy = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(left: 18, right: 18, top: 18, bottom: MediaQuery.viewInsetsOf(context).bottom + 18),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Text("New price alert", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
              const Spacer(),
              IconButton(onPressed: () => Navigator.pop(context, false), icon: const Icon(Icons.close_rounded, size: 20)),
            ],
          ),
          const SizedBox(height: 6),
          TextField(
            controller: _search,
            decoration: const InputDecoration(hintText: "Find a contract, e.g. NIFTY 24900", prefixIcon: Icon(Icons.search_rounded, size: 19)),
            onChanged: (v) {
              _debounce?.cancel();
              _debounce = Timer(const Duration(milliseconds: 300), () => _run(v));
            },
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 132,
            child: _hits.isEmpty
                ? const Center(child: Text("No matching contract.", style: TextStyle(color: Inx.muted, fontSize: 12)))
                : ListView.separated(
                    itemCount: _hits.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 6),
                    itemBuilder: (context, i) {
                      final h = _hits[i];
                      final on = _picked?.id == h.id;
                      return InkWell(
                        onTap: () => setState(() => _picked = h),
                        borderRadius: BorderRadius.circular(10),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                          decoration: BoxDecoration(
                            color: on ? Inx.green.withValues(alpha: 0.1) : Inx.surface2,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: on ? Inx.green.withValues(alpha: 0.5) : Inx.line),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(h.symbol, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
                                    Text(h.label, style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                                  ],
                                ),
                              ),
                              if (on) const Icon(Icons.check_circle_rounded, size: 17, color: Inx.green),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: SegmentedButton<String>(
                  segments: const [ButtonSegment(value: "above", label: Text("Above")), ButtonSegment(value: "below", label: Text("Below"))],
                  selected: {_condition},
                  onSelectionChanged: (s) => setState(() => _condition = s.first),
                  style: ButtonStyle(visualDensity: VisualDensity.compact),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _price,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(hintText: "Price"),
                ),
              ),
            ],
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(_error!, style: const TextStyle(color: Inx.red, fontSize: 12)),
          ],
          const SizedBox(height: 14),
          FilledButton(
            onPressed: _busy ? null : _save,
            child: _busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF04150C))) : const Text("Save alert"),
          ),
        ],
      ),
    );
  }
}
