import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class HomeScreen extends StatefulWidget {
  final Me me;
  final int unread;
  final VoidCallback onOpenPulse;
  final VoidCallback onOpenResearch;
  final void Function(Tip tip) onOpenTip;
  const HomeScreen({super.key, required this.me, required this.unread, required this.onOpenPulse, required this.onOpenResearch, required this.onOpenTip});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<IndexQuote> _indices = const [];
  List<PulseRow> _pulse = const [];
  String _mode = "FIXTURE";
  String _status = "";
  Timer? _timer;
  List<Tip> _tips = const [];
  Performance? _perf;
  int _open = 0;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 45), (_) => _load(silent: true));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final results = await Future.wait([
        Api.i.overview(),
        Api.i.signals(),
        Api.i.tips(limit: 3),
      ]);
      if (!mounted) return;
      final overview = results[0] as MarketOverview;
      final signals = results[1] as SignalsPage;
      setState(() {
        _indices = overview.indices;
        _mode = overview.mode;
        _status = overview.status;
        _pulse = signals.rows;
        final page = results[2] as TipPage;
        _tips = page.tips;
        _perf = page.performance;
        _open = page.open;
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

  @override
  Widget build(BuildContext context) {
    final buys = _pulse.where((p) => p.direction == "BUY").take(4).toList();
    final sells = _pulse.where((p) => p.direction == "SELL").take(4).toList();
    final signals = [...buys, ...sells];
    return RefreshIndicator(
      color: Inx.green,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
        children: [
          Row(
            children: [
              Text("Hello, ${widget.me.name.split(" ").first}", style: Theme.of(context).textTheme.headlineSmall),
              const Spacer(),
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(color: Inx.surface2, shape: BoxShape.circle, border: Border.all(color: Inx.line)),
                alignment: Alignment.center,
                child: Text(widget.me.name.isEmpty ? "I" : widget.me.name[0].toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w800)),
              ),
            ],
          ),
          const SizedBox(height: 14),
          GradientHeader(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Pill(widget.me.premium ? "PREMIUM" : "FREE", color: widget.me.premium ? Inx.gold : Inx.muted, solid: widget.me.premium),
                    const Spacer(),
                    Pill(_mode == "LIVE" ? "Live · NSE" : "Fixture fallback", color: _mode == "LIVE" ? Inx.green : Inx.muted),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    _stat("Open ideas", "$_open", Inx.text),
                    _divider(),
                    _stat("Win rate", _perf?.winRate == null ? "—" : "${_perf!.winRate!.toStringAsFixed(1)}%", Inx.green),
                    _divider(),
                    _stat("Unread", "${widget.unread}", widget.unread > 0 ? Inx.amber : Inx.muted),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  _perf == null
                      ? "Tracking your published calls."
                      : "Win rate counts automatic tracking only. ${_perf!.manualTotal} calls are on manual tracking and stay out of it.",
                  style: TextStyle(fontSize: 10.5, color: Inx.muted, height: 1.35),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          if (_loading) const Loading(),
          if (_error != null) ErrorState(message: _error!, onRetry: _load),
          if (!_loading && _error == null) ...[
            SectionTitle("Market now", hint: "${_status.isEmpty ? "Market" : _status} · ${_mode == "LIVE" ? "live NSE prices" : "fallback prices"}"),
            SizedBox(
              height: 84,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: _indices.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, i) {
                  final q = _indices[i];
                  final up = q.changePct >= 0;
                  return Container(
                    width: 128,
                    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 10),
                    decoration: BoxDecoration(color: Inx.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: Inx.line)),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(q.symbol, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Inx.muted)),
                        const Spacer(),
                        Text(money(q.ltp), style: mono(15)),
                        Text("${up ? "+" : ""}${q.changePct.toStringAsFixed(2)}%", style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: up ? Inx.green : Inx.red)),
                      ],
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 20),
            SectionTitle(
              "Pulse signals",
              hint: "Four rules on closed candles",
              trailing: TextButton(onPressed: widget.onOpenPulse, child: const Text("Open Pulse")),
            ),
            if (signals.isEmpty)
              const EmptyState(icon: Icons.radar_rounded, title: "No signal right now", body: "The rules did not agree on any name in this session. Nothing is forced.")
            else
              SizedBox(
                height: 92,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: signals.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (context, i) {
                    final p = signals[i];
                    final buy = p.direction == "BUY";
                    return Container(
                      width: 150,
                      padding: const EdgeInsets.all(11),
                      decoration: BoxDecoration(color: Inx.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: (buy ? Inx.green : Inx.red).withValues(alpha: 0.3))),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: Text(p.symbol, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5), maxLines: 1, overflow: TextOverflow.ellipsis)),
                              Pill(p.direction, color: buy ? Inx.green : Inx.red),
                            ],
                          ),
                          Text(p.name, style: const TextStyle(fontSize: 10.5, color: Inx.muted), maxLines: 1, overflow: TextOverflow.ellipsis),
                          const Spacer(),
                          Row(
                            children: [
                              Text(money(p.ltp), style: mono(12.5)),
                              const Spacer(),
                              Text("${p.changePct >= 0 ? "+" : ""}${p.changePct.toStringAsFixed(2)}%", style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: p.changePct >= 0 ? Inx.green : Inx.red)),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            const SizedBox(height: 20),
            SectionTitle(
              "Latest research",
              hint: "Published directly by the Owner Admin",
              trailing: TextButton(onPressed: widget.onOpenResearch, child: const Text("See all")),
            ),
            if (_tips.isEmpty)
              const EmptyState(icon: Icons.article_outlined, title: "No published ideas yet", body: "When the Owner publishes an idea it appears here with its contract and levels.")
            else
              ..._tips.map((t) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: IdeaCard(tip: t, onTap: () => widget.onOpenTip(t)),
                  )),
            const SizedBox(height: 6),
            Center(
              child: Text(
                "INSTOX is not a broker or an adviser. No idea is independently reviewed.",
                style: TextStyle(fontSize: 10.5, color: Inx.muted.withValues(alpha: 0.8)),
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _stat(String label, String value, Color color) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label.toUpperCase(), style: const TextStyle(fontSize: 9.5, letterSpacing: 0.7, fontWeight: FontWeight.w800, color: Inx.muted)),
          const SizedBox(height: 4),
          Text(value, style: mono(20, color: color, weight: FontWeight.w800)),
        ],
      ),
    );
  }

  Widget _divider() => Container(width: 1, height: 30, margin: const EdgeInsets.symmetric(horizontal: 10), color: Inx.line);
}
