import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

/// INSTOX Pulse: the rule-based scanner on closed daily candles.
class PulseScreen extends StatefulWidget {
  final List<PulseRow>? initialRows;
  const PulseScreen({super.key, this.initialRows});

  @override
  State<PulseScreen> createState() => _PulseScreenState();
}

class _PulseScreenState extends State<PulseScreen> {
  List<PulseRow> _rows = const [];
  bool _loading = true;
  String? _error;
  String _filter = "ALL";
  String _mode = "FIXTURE";
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (widget.initialRows != null) {
      _rows = widget.initialRows!;
      _loading = false;
    } else {
      _load();
    }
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
      final page = await Api.i.signals();
      if (!mounted) return;
      setState(() {
        _rows = page.rows;
        _mode = page.mode;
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

  int _count(String direction) => _rows.where((r) => r.direction == direction).length;

  @override
  Widget build(BuildContext context) {
    final filtered = _filter == "ALL" ? _rows : _rows.where((r) => r.direction == _filter).toList();
    final asOf = _rows.isEmpty ? null : _rows.first.asOf;
    return RefreshIndicator(
      color: Inx.green,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
        children: [
          Row(
            children: [
              Text("Pulse", style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(width: 8),
              Pill(_mode == "LIVE" ? "Live · NSE" : "Fallback", color: _mode == "LIVE" ? Inx.green : Inx.muted),
              const Spacer(),
              if (asOf != null) Text("Scanned ${shortDate(asOf)}", style: const TextStyle(fontSize: 11, color: Inx.muted)),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            "Rule-based scanner on closed daily candles with live NSE quotes. Rules use EMA 20/50, RSI 14 and the previous-session CPR.",
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(child: _countTile("Buy", _count("BUY"), Inx.green)),
              const SizedBox(width: 8),
              Expanded(child: _countTile("Sell", _count("SELL"), Inx.red)),
              const SizedBox(width: 8),
              Expanded(child: _countTile("Sideways", _count("SIDEWAYS"), Inx.blue)),
              const SizedBox(width: 8),
              Expanded(child: _countTile("No setup", _count("NO_SIGNAL"), Inx.muted)),
            ],
          ),
          const SizedBox(height: 14),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final f in [("ALL", "All"), ("BUY", "Buy"), ("SELL", "Sell"), ("SIDEWAYS", "Sideways"), ("NO_SIGNAL", "No setup")])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(f.$2),
                      selected: _filter == f.$1,
                      onSelected: (_) => setState(() => _filter = f.$1),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Padding(padding: EdgeInsets.only(top: 30), child: Loading())
          else if (_error != null)
            ErrorState(message: _error!, onRetry: _load)
          else if (filtered.isEmpty)
            EmptyState(
              icon: Icons.radar_rounded,
              title: "No signals in this filter",
              body: _rows.isEmpty
                  ? "The rules did not agree on any name in this session. Nothing is forced."
                  : "Choose another filter to see the full scan.",
            )
          else ...[
            ...filtered.map((r) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _SignalCard(row: r),
                )),
            const SizedBox(height: 6),
            InxCard(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.shield_outlined, size: 16, color: Inx.muted),
                      const SizedBox(width: 6),
                      const Text("How to read this", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                    ],
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    "BUY needs close above EMA 20 and EMA 50, RSI 14 in 55–70, and close above the CPR upper bound. SELL is the mirror. SIDEWAYS needs RSI 45–55 inside the CPR. Nothing here is a recommendation.",
                    style: TextStyle(fontSize: 11.5, color: Inx.muted, height: 1.45),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _countTile(String label, int value, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(color: Inx.surface, borderRadius: BorderRadius.circular(14), border: Border.all(color: Inx.line)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label.toUpperCase(), style: const TextStyle(fontSize: 8.5, letterSpacing: 0.5, fontWeight: FontWeight.w800, color: Inx.muted), maxLines: 1, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 4),
          Text("$value", style: mono(20, color: color, weight: FontWeight.w800)),
        ],
      ),
    );
  }
}

class _SignalCard extends StatefulWidget {
  final PulseRow row;
  const _SignalCard({required this.row});

  @override
  State<_SignalCard> createState() => _SignalCardState();
}

class _SignalCardState extends State<_SignalCard> {
  bool _open = false;

  Color get _color {
    switch (widget.row.direction) {
      case "BUY":
        return Inx.green;
      case "SELL":
        return Inx.red;
      case "SIDEWAYS":
        return Inx.blue;
      default:
        return Inx.muted;
    }
  }

  String get _label {
    switch (widget.row.direction) {
      case "BUY":
        return "BUY";
      case "SELL":
        return "SELL";
      case "SIDEWAYS":
        return "SIDEWAYS";
      default:
        return "NO SETUP";
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = widget.row;
    final up = r.changePct >= 0;
    final solid = r.direction == "BUY" || r.direction == "SELL";
    return InxCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      onTap: () => setState(() => _open = !_open),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(r.symbol, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, letterSpacing: -0.3), maxLines: 1, overflow: TextOverflow.ellipsis),
              ),
              Pill(_label, color: _color, solid: solid),
              const SizedBox(width: 8),
              Text(
                "${up ? "+" : ""}${r.changePct.toStringAsFixed(2)}%",
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: up ? Inx.green : Inx.red),
              ),
            ],
          ),
          const SizedBox(height: 2),
          Text(r.name, style: Theme.of(context).textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 10),
          Row(
            children: [
              Text(money(r.ltp), style: mono(17)),
              const SizedBox(width: 6),
              const Text("Close", style: TextStyle(fontSize: 10.5, color: Inx.muted)),
              const Spacer(),
              if (r.rules.isNotEmpty) ...[
                Text("${r.passedCount}/${r.rules.length} rules", style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _color)),
                const SizedBox(width: 4),
              ],
              Icon(_open ? Icons.expand_less_rounded : Icons.expand_more_rounded, size: 18, color: Inx.muted),
            ],
          ),
          if (r.rules.isNotEmpty) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                for (var i = 0; i < r.rules.length; i++) ...[
                  if (i > 0) const SizedBox(width: 4),
                  Expanded(
                    child: Container(
                      height: 4,
                      decoration: BoxDecoration(
                        color: r.rules[i].passed ? Inx.green : Inx.line,
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ],
          if (_open) ...[
            const SizedBox(height: 12),
            const Divider(),
            const SizedBox(height: 10),
            if (r.rules.isNotEmpty) ...[
              ...r.rules.map((rule) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 20,
                          height: 20,
                          decoration: BoxDecoration(color: (rule.passed ? Inx.green : Inx.red).withValues(alpha: 0.12), shape: BoxShape.circle),
                          child: Icon(rule.passed ? Icons.check_rounded : Icons.close_rounded, size: 13, color: rule.passed ? Inx.green : Inx.red),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(rule.label, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
                              const SizedBox(height: 1),
                              Text(rule.detail, style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                            ],
                          ),
                        ),
                        const SizedBox(width: 6),
                        Pill(rule.passed ? "PASS" : "FAIL", color: rule.passed ? Inx.green : Inx.red),
                      ],
                    ),
                  )),
            ],
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                if (r.rsi14 != 0) _chip("RSI14 ${r.rsi14.toStringAsFixed(1)}"),
                if (r.ema20 != 0) _chip("EMA20 ${r.ema20.toStringAsFixed(2)}"),
                if (r.ema50 != 0) _chip("EMA50 ${r.ema50.toStringAsFixed(2)}"),
                if (r.cprLower != 0 || r.cprUpper != 0) _chip("CPR ${r.cprLower.toStringAsFixed(2)} – ${r.cprUpper.toStringAsFixed(2)}"),
                if (r.score != 0) _chip("Score ${r.score}"),
              ],
            ),
            if (r.rules.isEmpty)
              const Text("No rule detail was sent for this row.", style: TextStyle(fontSize: 11.5, color: Inx.muted)),
          ],
        ],
      ),
    );
  }

  Widget _chip(String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(color: Inx.surface2, borderRadius: BorderRadius.circular(8)),
      child: Text(text, style: mono(11, color: Inx.muted, weight: FontWeight.w600)),
    );
  }
}
