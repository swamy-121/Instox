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

  @override
  void initState() {
    super.initState();
    _tip = widget.seed;
    _load();
  }

  Future<void> _load() async {
    try {
      final tip = await Api.i.tip(widget.id);
      if (!mounted) return;
      setState(() {
        _tip = tip;
        _loading = false;
        _error = null;
      });
    } on ApiError catch (e) {
      if (!mounted) return;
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
      toast(context, "Alert saved: ${tip.symbol} ${tip.side == "BUY" ? "above" : "below"} ${money(price)} ($label).");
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
                    InxCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Pill(tip!.side, color: sideColor(tip.side), solid: true),
                              const SizedBox(width: 6),
                              Pill(tip.category, color: Inx.blue),
                              if (tip.isPremium) ...[const SizedBox(width: 6), const Pill("Premium", color: Inx.gold)],
                              const Spacer(),
                              if (tip.version != null) Text("v${tip.version}", style: const TextStyle(fontSize: 11, color: Inx.muted)),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Text(tip.name.isEmpty ? tip.symbol : tip.name, style: Theme.of(context).textTheme.headlineSmall),
                          const SizedBox(height: 4),
                          Text(tip.contract?.line ?? tip.instrumentId, style: Theme.of(context).textTheme.bodySmall),
                          const SizedBox(height: 12),
                          const Divider(),
                          const SizedBox(height: 10),
                          _row("Published", "${shortDate(tip.publishedAt)} · ${tip.publisherName ?? "Owner Admin"}"),
                          _row("Valid until", shortDate(tip.expiresAt)),
                          if (tip.contract?.id != null) _row("Contract ID", tip.contract!.id!),
                          if (tip.contract?.lotSize != null) _row("Lot size", "${tip.contract!.lotSize}"),
                          if (tip.contract?.quoteUnit != null) _row("Quote unit", tip.contract!.quoteUnit!),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    InxCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Text("Levels", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                              const Spacer(),
                              Text(tip.priceBasis ?? "Contract price / premium", style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                            ],
                          ),
                          const SizedBox(height: 10),
                          LevelGrid(tip: tip),
                          if (!tip.locked) ...[
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                const Icon(Icons.bolt_rounded, size: 14, color: Inx.muted),
                                const SizedBox(width: 4),
                                Text(tip.trackingLabel, style: const TextStyle(fontSize: 11.5, color: Inx.muted)),
                                const Spacer(),
                                if (tip.ltp != null) Text("Now ${money(tip.ltp)}", style: mono(12.5, color: Inx.muted)),
                              ],
                            ),
                            if (tip.priceSource != null)
                              Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text("Price source: ${tip.priceSource}. Fixture data, never shown as live.", style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                              ),
                          ],
                        ],
                      ),
                    ),
                    if (tip.locked) ...[
                      const SizedBox(height: 12),
                      FilledButton.icon(
                        onPressed: _upgrade,
                        icon: const Icon(Icons.workspace_premium_rounded, size: 18),
                        label: const Text("See Premium plans"),
                        style: FilledButton.styleFrom(backgroundColor: Inx.gold, foregroundColor: const Color(0xFF1A1200)),
                      ),
                    ],
                    if (!tip.locked) ...[
                      const SizedBox(height: 12),
                      InxCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text("Alerts on this contract", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                            const SizedBox(height: 4),
                            Text("The phone checks for new items in the background. A price alert fires when the fixture price crosses your level.", style: Theme.of(context).textTheme.bodySmall),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                OutlinedButton(
                                  onPressed: _busy || tip.targets.isEmpty ? null : () => _alertAt(tip.targets.first, "Target 1"),
                                  child: Text("Alert at T1 ${tip.targets.isEmpty ? "" : money(tip.targets.first)}"),
                                ),
                                OutlinedButton(
                                  onPressed: _busy || tip.sl == null ? null : () => _alertAt(tip.sl!, "Stop"),
                                  child: Text("Alert at stop ${tip.sl == null ? "" : money(tip.sl)}"),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (tip.rationale != null && tip.rationale!.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      InxCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text("Why this idea", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                            const SizedBox(height: 6),
                            Text(tip.rationale!, style: const TextStyle(height: 1.5, fontSize: 13.5)),
                          ],
                        ),
                      ),
                    ],
                    if (tip.events.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      InxCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text("Record", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                            const SizedBox(height: 4),
                            Text("Append-only. A correction keeps the earlier version.", style: Theme.of(context).textTheme.bodySmall),
                            const SizedBox(height: 10),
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
                      ),
                    ],
                    const SizedBox(height: 16),
                    Text(
                      "This is research, not advice. INSTOX does not place orders and does not promise returns. No idea is independently reviewed.",
                      style: TextStyle(fontSize: 10.5, color: Inx.muted.withValues(alpha: 0.85), height: 1.4),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
    );
  }

  Widget _row(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 96, child: Text(label, style: const TextStyle(fontSize: 11.5, color: Inx.muted))),
          Expanded(child: Text(value, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, height: 1.35))),
        ],
      ),
    );
  }
}
