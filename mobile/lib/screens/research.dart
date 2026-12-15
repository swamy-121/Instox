import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class ResearchScreen extends StatefulWidget {
  final void Function(Tip tip) onOpenTip;
  const ResearchScreen({super.key, required this.onOpenTip});

  @override
  State<ResearchScreen> createState() => _ResearchScreenState();
}

class _ResearchScreenState extends State<ResearchScreen> {
  final _search = TextEditingController();
  Timer? _debounce;
  String _status = "open";
  String _view = "all";
  List<Tip> _tips = const [];
  Performance? _perf;
  int _open = 0;
  int _closed = 0;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await Api.i.tips(view: _view, status: _status, q: _search.text);
      if (!mounted) return;
      setState(() {
        _tips = page.tips;
        _perf = page.performance;
        _open = page.open;
        _closed = page.closed;
        _loading = false;
      });
    } on ApiError catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  void _onSearch(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), _load);
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: Inx.green,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
        children: [
          Text("Research", style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 4),
          Text(
            "$_open open · $_closed closed. Every idea shows its exact contract, the price basis and who published it.",
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _search,
            textInputAction: TextInputAction.search,
            onChanged: _onSearch,
            onSubmitted: (_) => _load(),
            decoration: InputDecoration(
              hintText: "Search symbol, e.g. NIFTY or SBIN",
              prefixIcon: const Icon(Icons.search_rounded, size: 20, color: Inx.muted),
              suffixIcon: _search.text.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.close_rounded, size: 18),
                      onPressed: () {
                        _search.clear();
                        _load();
                      },
                    ),
            ),
          ),
          const SizedBox(height: 10),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final s in [("open", "Open"), ("closed", "Closed"), ("all", "All")])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(s.$2),
                      selected: _status == s.$1,
                      onSelected: (_) {
                        setState(() => _status = s.$1);
                        _load();
                      },
                    ),
                  ),
                const SizedBox(width: 8),
                Container(width: 1, height: 22, color: Inx.line),
                const SizedBox(width: 8),
                for (final v in [("all", "Every plan"), ("free", "Free"), ("premium", "Premium")])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(v.$2),
                      selected: _view == v.$1,
                      onSelected: (_) {
                        setState(() => _view = v.$1);
                        _load();
                      },
                    ),
                  ),
              ],
            ),
          ),
          if (_perf != null && _perf!.total > 0) ...[
            const SizedBox(height: 12),
            InxCard(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text("AUTO-TRACKED WIN RATE", style: TextStyle(fontSize: 9.5, letterSpacing: 0.6, fontWeight: FontWeight.w800, color: Inx.muted)),
                        const SizedBox(height: 3),
                        Text(_perf!.winRate == null ? "No closed auto calls yet" : "${_perf!.winRate!.toStringAsFixed(1)}%", style: mono(18, color: Inx.green)),
                      ],
                    ),
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text("${_perf!.total} eligible calls", style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                      Text("${_perf!.manualTotal} on manual tracking", style: const TextStyle(fontSize: 10.5, color: Inx.muted)),
                    ],
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),
          if (_loading)
            const Padding(padding: EdgeInsets.only(top: 30), child: Loading())
          else if (_error != null)
            ErrorState(message: _error!, onRetry: _load)
          else if (_tips.isEmpty)
            const EmptyState(
              icon: Icons.search_off_rounded,
              title: "Nothing matches",
              body: "Clear a filter or the search text to see the full list.",
            )
          else
            ..._tips.map((t) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: IdeaCard(tip: t, onTap: () => widget.onOpenTip(t)),
                )),
        ],
      ),
    );
  }
}
