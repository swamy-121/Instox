import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class IdeaDetailScreen extends StatefulWidget {
  final String id;
  final Tip? seed;
  const IdeaDetailScreen({super.key, required this.id, this.seed});

  @override
  State<IdeaDetailScreen> createState() => _IdeaDetailScreenState();
}

class _IdeaDetailScreenState extends State<IdeaDetailScreen> {
  Tip? _tip;
  bool _loading = true;
  String? _error;
  bool _busy = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _tip = widget.seed;
    _load();
    _timer = Timer.periodic(const Duration(seconds: 40), (_) => _load(silent: true));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    try {
      final tip = await Api.i.tip(widget.id);
      if (!mounted) return;
      setState(() {
        _tip = tip;
        _loading = false;
        _error = null;
      });
    } on ApiError catch (e) {
      if (!mounted || silent) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _alertAt(double price, String label) async {
    final tip = _tip;
    if (tip == null) return;
    setState(() => _busy = true);
    try {
      await Api.i.addAlert(instrumentId: tip.instrumentId, condition: tip.side == "BUY" ? "above" : "below", price: price);
      if (!mounted) return;
      toast(context, "Alert saved: ${tip.symbol} ${tip.side == "BUY" ? "above" : "below"} ${money(price)} ($label). It fires once on the live price, then closes.");
    } on ApiError catch (e) {
      if (!mounted) return;
      toast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _upgrade() async {
    final uri = Uri.parse("${Api.base}/app/plans");
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      if (!mounted) return;
      toast(context, "Open ${Api.base}/app/plans in a browser to see plans.");
    }
  }

  @override
  Widget build(BuildContext context) {
    final tip = _tip;
    return Scaffold(
      appBar: AppBar(
        title: Text(tip?.symbol ?? "Idea"),
        actions: [
          if (tip != null) Padding(padding: const EdgeInsets.only(right: 14), child: Center(child: Pill(tip.statusLabel, color: statusColor(tip.status)))),
        ],
      ),
      body: _loading && tip == null
          ? const Loading()
          : _error != null && tip == null
              ? Padding(padding: const EdgeInsets.all(16), child: ErrorState(message: _error!, onRetry: _load))
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                  children: [
                    _header(tip!),
                    const SizedBox(height: 12),
                    _levels(tip),
                    if (tip.locked) ...[
                      const SizedBox(height: 12),
                      FilledButton.icon(
                        onPressed: _upgrade,
                        icon: const Icon(Icons.workspace_premium_rounded, size: 18),
                        label: const Text("See Premium plans"),
                        style: FilledButton.styleFrom(backgroundColor: Inx.gold, foregroundColor: Colors.white),
                      ),
                    ],
                    if (!tip.locked) ...[
                      const SizedBox(height: 12),
                      _alertsCard(tip),
                    ],
                    if (tip.rationale != null && tip.rationale!.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      InxCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            _cardTitle(Icons.lightbulb_outline_rounded, "Why this idea"),
                            const SizedBox(height: 8),
                            Text(tip.rationale!, style: const TextStyle(height: 1.55, fontSize: 13.5)),
                          ],
                        ),
                      ),
                    ],
                    if (tip.events.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      _recordCard(tip),
                    ],
                    const SizedBox(height: 16),
                    Text(
                      "This is research, not advice. INSTOX does not place orders and does not promise returns. No idea is independently reviewed.",
                      style: TextStyle(fontSize: 10.5, color: Inx.muted.withValues(alpha: 0.9), height: 1.4),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
    );
  }

  Widget _header(Tip tip) {
    final publisher = tip.publisherName ?? "Owner Admin";
    return InxCard(
      padding: const EdgeInsets.fromLTRB(18, 16, 18, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Pill(tip.side, color: sideColor(tip.side), solid: true),
              const SizedBox(width: 6),
              Pill(tip.category, color: Inx.blue),
              if (tip.isPremium) ...[const SizedBox(width: 6), const Pill("Premium", color: Inx.gold)],
              const Spacer(),
              if (tip.version != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: Inx.surface2, borderRadius: BorderRadius.circular(999)),
                  child: Text("v${tip.version}", style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: Inx.muted)),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Text(tip.name.isEmpty ? tip.symbol : tip.name, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 4),
          Text(tip.contract?.line ?? tip.instrumentId, style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(child: _fact("Published", "${shortDate(tip.publishedAt)} · $publisher")),
              const SizedBox(width: 8),
              Expanded(child: _fact("Valid until", shortDate(tip.expiresAt))),
            ],
          ),
          if (tip.contract?.lotSize != null || tip.contract?.quoteUnit != null) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                if (tip.contract?.lotSize != null) Expanded(child: _fact("Lot size", "${tip.contract!.lotSize}")),
                if (tip.contract?.lotSize != null && tip.contract?.quoteUnit != null) const SizedBox(width: 8),
                if (tip.contract?.quoteUnit != null) Expanded(child: _fact("Quote unit", tip.contract!.quoteUnit!)),
              ],
            ),
          ],
          if (tip.contract?.id != null) ...[
            const SizedBox(height: 8),
            _fact("Contract ID", tip.contract!.id!, monoValue: true),
          ],
        ],
      ),
    );
  }

  Widget _fact(String label, String value, {bool monoValue = false}) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: Inx.surface2, borderRadius: BorderRadius.circular(12)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label.toUpperCase(), style: const TextStyle(fontSize: 9, letterSpacing: 0.6, fontWeight: FontWeight.w800, color: Inx.muted)),
          const SizedBox(height: 3),
          Text(
            value,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: monoValue
                ? mono(11.5, weight: FontWeight.w600)
                : const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, height: 1.3),
          ),
        ],
      ),
    );
  }

  Widget _levels(Tip tip) {
    return InxCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _cardTitle(Icons.stacked_line_chart_rounded, "Levels"),
              const Spacer(),
              Text(tip.priceBasis ?? "Contract price / premium", style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
            ],
          ),
          const SizedBox(height: 12),
          LevelGrid(tip: tip),
          if (!tip.locked && tip.priceSource != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(color: Inx.surface2, borderRadius: BorderRadius.circular(12)),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(tip.trackingMode == "auto" ? Icons.bolt_rounded : Icons.edit_note_rounded, size: 15, color: Inx.muted),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(tip.trackingLabel, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Inx.muted)),
                        const SizedBox(height: 1),
                        Text(
                          tip.priceSource != null && tip.priceSource!.contains("Yahoo")
                              ? "Price source: ${tip.priceSource}. Live quote; refreshes while this screen is open."
                              : "Price source: ${tip.priceSource}. Fallback price, not live.",
                          style: const TextStyle(fontSize: 10.5, color: Inx.muted, height: 1.35),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _alertsCard(Tip tip) {
    return InxCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _cardTitle(Icons.notifications_active_outlined, "Alerts on this contract"),
          const SizedBox(height: 4),
          Text(
            "Price alerts check the live market price. Each alert fires once, then closes after hitting your level. Turn it back on in Alerts to re-arm.",
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _alertTile(
                  icon: Icons.flag_rounded,
                  label: "Alert at Target 1",
                  price: tip.targets.isEmpty ? null : money(tip.targets.first),
                  color: Inx.green,
                  enabled: !_busy && tip.targets.isNotEmpty,
                  onTap: () => _alertAt(tip.targets.first, "Target 1"),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _alertTile(
                  icon: Icons.shield_outlined,
                  label: "Alert at stop",
                  price: tip.sl == null ? null : money(tip.sl),
                  color: Inx.red,
                  enabled: !_busy && tip.sl != null,
                  onTap: () => _alertAt(tip.sl!, "Stop"),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _alertTile({
    required IconData icon,
    required String label,
    required String? price,
    required Color color,
    required bool enabled,
    required VoidCallback onTap,
  }) {
    return Opacity(
      opacity: enabled ? 1 : 0.5,
      child: InkWell(
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.06),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: color.withValues(alpha: 0.25)),
          ),
          child: Row(
            children: [
              Container(
                width: 30,
                height: 30,
                decoration: BoxDecoration(color: color.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(9)),
                child: Icon(icon, size: 16, color: color),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: Inx.muted), maxLines: 1, overflow: TextOverflow.ellipsis),
                    const SizedBox(height: 2),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(price ?? "—", style: mono(13.5, color: color, weight: FontWeight.w800), maxLines: 1),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _recordCard(Tip tip) {
    return InxCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _cardTitle(Icons.history_rounded, "Record"),
          const SizedBox(height: 4),
          Text("Append-only. A correction keeps the earlier version.", style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 12),
          ...tip.events.reversed.map((e) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      margin: const EdgeInsets.only(top: 5),
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(color: statusColor(e.type == "SL" ? "STOPPED" : "ACTIVE"), shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(e.label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
                              if (e.price != null) ...[
                                const SizedBox(width: 6),
                                Text(money(e.price), style: mono(12, color: Inx.muted)),
                              ],
                              const Spacer(),
                              Text(shortDate(e.at), style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                            ],
                          ),
                          if (e.note != null && e.note!.isNotEmpty)
                            Padding(padding: const EdgeInsets.only(top: 2), child: Text(e.note!, style: const TextStyle(fontSize: 11.5, color: Inx.muted, height: 1.4))),
                        ],
                      ),
                    ),
                  ],
                ),
              )),
        ],
      ),
    );
  }

  Widget _cardTitle(IconData icon, String title) {
    return Row(
      children: [
        Icon(icon, size: 17, color: Inx.green),
        const SizedBox(width: 6),
        Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
      ],
    );
  }
}
