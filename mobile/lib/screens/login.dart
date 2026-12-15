import 'package:flutter/material.dart';

import '../api.dart';
import '../theme.dart';
import '../widgets.dart';

class LoginScreen extends StatefulWidget {
  final Future<void> Function() onSignedIn;
  const LoginScreen({super.key, required this.onSignedIn});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _mobile = TextEditingController();
  final _code = TextEditingController();
  final _mobileFocus = FocusNode();
  String? _challengeId;
  String? _devCode;
  bool _busy = false;
  String? _error;
  bool _demoOpen = false;

  @override
  void dispose() {
    _mobile.dispose();
    _code.dispose();
    _mobileFocus.dispose();
    super.dispose();
  }

  String? _cleanMobile() {
    final digits = _mobile.text.replaceAll(RegExp(r"\D"), "");
    if (digits.length == 12 && digits.startsWith("91")) return digits.substring(2);
    if (digits.length == 10 && RegExp(r"^[6-9]").hasMatch(digits)) return digits;
    return null;
  }

  Future<void> _request() async {
    setState(() {
      _error = null;
      _busy = true;
    });
    try {
      final mobile = _cleanMobile();
      if (mobile == null) throw ApiError("Enter a valid 10-digit Indian mobile number.", 422);
      final data = await Api.i.requestOtp(mobile);
      setState(() {
        _challengeId = data["challengeId"] as String?;
        _devCode = data["devCode"] as String?;
      });
    } on ApiError catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verify() async {
    setState(() {
      _error = null;
      _busy = true;
    });
    try {
      if (_challengeId == null) throw ApiError("Request a code first.", 400);
      await Api.i.verifyOtp(_challengeId!, _code.text.trim());
      await widget.onSignedIn();
    } on ApiError catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _demo(String mobile) async {
    setState(() {
      _error = null;
      _busy = true;
    });
    try {
      await Api.i.demo(mobile);
      await widget.onSignedIn();
    } on ApiError catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final step = _challengeId == null ? 0 : 1;
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(22, 28, 22, 28),
          children: [
            Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(color: Inx.green, borderRadius: BorderRadius.circular(11)),
                  alignment: Alignment.center,
                  child: const Text("I", style: TextStyle(color: Color(0xFF04150C), fontWeight: FontWeight.w900, fontSize: 20)),
                ),
                const SizedBox(width: 10),
                const Text("INSTOX", style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, letterSpacing: 0.5)),
                const Spacer(),
                const Pill("Research app", color: Inx.blue),
              ],
            ),
            const SizedBox(height: 34),
            Text("Every idea, with its exact contract and levels.", style: Theme.of(context).textTheme.displaySmall),
            const SizedBox(height: 10),
            Text(
              "Track published research, get target and stop alerts, and keep the evidence with each call. The Owner Admin publishes directly. No idea is independently reviewed.",
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Inx.muted),
            ),
            const SizedBox(height: 28),
            InxCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(step == 0 ? "Sign in with your mobile" : "Enter the 6-digit code", style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                  const SizedBox(height: 12),
                  if (step == 0) ...[
                    TextField(
                      controller: _mobile,
                      focusNode: _mobileFocus,
                      keyboardType: TextInputType.phone,
                      maxLength: 10,
                      style: mono(17),
                      decoration: const InputDecoration(hintText: "10-digit mobile", counterText: "", prefixText: "+91  "),
                      onSubmitted: (_) => _request(),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: _busy ? null : _request,
                      child: _busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF04150C))) : const Text("Send code"),
                    ),
                  ] else ...[
                    Text("Code sent to +91 ${_mobile.text}", style: Theme.of(context).textTheme.bodySmall),
                    if (_devCode != null) ...[
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                        decoration: BoxDecoration(color: Inx.amber.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(10), border: Border.all(color: Inx.amber.withValues(alpha: 0.3))),
                        child: Text("Sandbox code: $_devCode", style: const TextStyle(color: Inx.amber, fontSize: 12, fontWeight: FontWeight.w700)),
                      ),
                    ],
                    const SizedBox(height: 10),
                    TextField(
                      controller: _code,
                      keyboardType: TextInputType.number,
                      maxLength: 6,
                      style: mono(22),
                      textAlign: TextAlign.center,
                      decoration: const InputDecoration(hintText: "••••••", counterText: ""),
                      onSubmitted: (_) => _verify(),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(onPressed: _busy ? null : _verify, child: _busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF04150C))) : const Text("Verify and continue")),
                    TextButton(
                      onPressed: _busy
                          ? null
                          : () => setState(() {
                                _challengeId = null;
                                _code.clear();
                              }),
                      child: const Text("Use a different number"),
                    ),
                  ],
                  if (_error != null) ...[
                    const SizedBox(height: 10),
                    Text(_error!, style: const TextStyle(color: Inx.red, fontSize: 12.5, fontWeight: FontWeight.w600)),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 18),
            InkWell(
              onTap: () => setState(() => _demoOpen = !_demoOpen),
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Row(
                  children: [
                    const Icon(Icons.bolt_rounded, size: 16, color: Inx.amber),
                    const SizedBox(width: 6),
                    const Text("Demo access", style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                    const Spacer(),
                    Icon(_demoOpen ? Icons.expand_less_rounded : Icons.expand_more_rounded, size: 18, color: Inx.muted),
                  ],
                ),
              ),
            ),
            if (_demoOpen)
              InxCard(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    _demoRow("Free member", "Aarav Mehta · Free research only", "9876543210"),
                    const Divider(height: 18),
                    _demoRow("Premium member", "Priya Sharma · all levels and alerts", "9876543211"),
                    const SizedBox(height: 8),
                    const Text(
                      "These are sandbox accounts. Anyone with this app can use them, so remove them before real data is loaded.",
                      style: TextStyle(fontSize: 11, color: Inx.muted),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 26),
            const Text(
              "Prices are fixture data. INSTOX does not place orders, does not give advice and does not promise returns.",
              style: TextStyle(fontSize: 11, color: Inx.muted, height: 1.4),
            ),
          ],
        ),
      ),
    );
  }

  Widget _demoRow(String title, String sub, String mobile) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
              Text(sub, style: const TextStyle(fontSize: 11, color: Inx.muted)),
            ],
          ),
        ),
        TextButton(
          onPressed: _busy ? null : () => _demo(mobile),
          child: const Text("Open"),
        ),
      ],
    );
  }
}
