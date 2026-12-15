import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api.dart';
import '../models.dart';
import '../notifications.dart';
import '../theme.dart';
import '../widgets.dart';

class ProfileScreen extends StatefulWidget {
  final Me me;
  final Future<void> Function() onSignOut;
  const ProfileScreen({super.key, required this.me, required this.onSignOut});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _enabled = true;
  bool _ideas = true;
  bool _targets = true;
  bool _stops = true;
  bool _priceAlerts = true;
  int _quietStart = 22;
  int _quietEnd = 7;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final p = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      _enabled = p.getBool("notify.enabled") ?? true;
      _ideas = p.getBool("notify.ideas") ?? true;
      _targets = p.getBool("notify.targets") ?? true;
      _stops = p.getBool("notify.stops") ?? true;
      _priceAlerts = p.getBool("notify.priceAlerts") ?? true;
      _quietStart = p.getInt("notify.quietStart") ?? 22;
      _quietEnd = p.getInt("notify.quietEnd") ?? 7;
      _ready = true;
    });
  }

  Future<void> _set(String key, bool value) async {
    final p = await SharedPreferences.getInstance();
    await p.setBool(key, value);
    setState(() {
      switch (key) {
        case "notify.enabled":
          _enabled = value;
        case "notify.ideas":
          _ideas = value;
        case "notify.targets":
          _targets = value;
        case "notify.stops":
          _stops = value;
        case "notify.priceAlerts":
          _priceAlerts = value;
      }
    });
  }

  Future<void> _quietTime({required bool start}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: start ? _quietStart : _quietEnd, minute: 0),
      builder: (context, child) => Theme(
        data: Theme.of(context).copyWith(
          timePickerTheme: const TimePickerThemeData(backgroundColor: Inx.surface2),
        ),
        child: child!,
      ),
    );
    if (picked == null) return;
    final p = await SharedPreferences.getInstance();
    if (start) {
      await p.setInt("notify.quietStart", picked.hour);
      setState(() => _quietStart = picked.hour);
    } else {
      await p.setInt("notify.quietEnd", picked.hour);
      setState(() => _quietEnd = picked.hour);
    }
  }

  Future<void> _test() async {
    final granted = await NotificationService.i.requestPermission();
    if (!granted) {
      if (!mounted) return;
      toast(context, "Notifications are blocked for INSTOX in phone settings.");
      return;
    }
    final shown = await NotificationService.i.poll();
    if (!mounted) return;
    toast(context, shown == 0 ? "No new items right now. The next check is automatic." : "$shown notification(s) sent.");
  }

  Future<void> _open(String path) async {
    final uri = Uri.parse("${Api.base}$path");
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      if (!mounted) return;
      toast(context, "Open ${Api.base}$path in a browser.");
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
      children: [
        Text("Account", style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 12),
        GradientHeader(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(color: Inx.green.withValues(alpha: 0.16), shape: BoxShape.circle, border: Border.all(color: Inx.green.withValues(alpha: 0.4))),
                    alignment: Alignment.center,
                    child: Text(widget.me.name.isEmpty ? "I" : widget.me.name[0].toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 19, color: Inx.green)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(widget.me.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                        Text("+91 ${widget.me.mobile}", style: const TextStyle(fontSize: 12, color: Inx.muted)),
                      ],
                    ),
                  ),
                  Pill(widget.me.plan.toUpperCase(), color: widget.me.premium ? Inx.gold : Inx.muted, solid: widget.me.premium),
                ],
              ),
              if (widget.me.subscriptionEnd != null) ...[
                const SizedBox(height: 12),
                Text("Plan renews or ends ${shortDate(widget.me.subscriptionEnd)}", style: const TextStyle(fontSize: 11.5, color: Inx.muted)),
              ],
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _open("/app/plans"),
                      child: Text(widget.me.premium ? "Manage plan" : "See Premium"),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        const SectionTitle("Notifications", hint: "Checked in the background every 15 minutes"),
        InxCard(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Column(
            children: [
              _switch("Allow notifications", "Master switch for this phone.", _enabled, (v) => _set("notify.enabled", v)),
              const Divider(),
              _switch("New research ideas", "When the Owner publishes an idea.", _ideas, (v) => _set("notify.ideas", v), disabled: !_enabled),
              const Divider(),
              _switch("Target hits", "When an idea reaches a target.", _targets, (v) => _set("notify.targets", v), disabled: !_enabled),
              const Divider(),
              _switch("Stop hits", "When an idea hits its stop.", _stops, (v) => _set("notify.stops", v), disabled: !_enabled),
              const Divider(),
              _switch("Price alerts", "Your own alert levels.", _priceAlerts, (v) => _set("notify.priceAlerts", v), disabled: !_enabled),
              const Divider(),
              ListTile(
                contentPadding: EdgeInsets.zero,
                enabled: _enabled,
                title: const Text("Quiet hours", style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700)),
                subtitle: Text("No notification from ${_quietStart.toString().padLeft(2, "0")}:00 to ${_quietEnd.toString().padLeft(2, "0")}:00.", style: const TextStyle(fontSize: 11.5, color: Inx.muted)),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextButton(onPressed: _enabled ? () => _quietTime(start: true) : null, child: Text("${_quietStart.toString().padLeft(2, "0")}:00")),
                    TextButton(onPressed: _enabled ? () => _quietTime(start: false) : null, child: Text("${_quietEnd.toString().padLeft(2, "0")}:00")),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: _ready ? _test : null,
          icon: const Icon(Icons.notifications_active_rounded, size: 18),
          label: const Text("Check for new alerts now"),
        ),
        const SizedBox(height: 20),
        const SectionTitle("About INSTOX"),
        InxCard(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          child: Column(
            children: [
              _link("Pricing and plans", Icons.workspace_premium_rounded, () => _open("/app/plans")),
              const Divider(),
              _link("Risk disclosure", Icons.shield_outlined, () => _open("/legal/risk")),
              const Divider(),
              _link("Refund and research disclosures", Icons.receipt_long_rounded, () => _open("/legal/refund")),
              const Divider(),
              _link("Terms of service", Icons.description_outlined, () => _open("/legal/terms")),
              const Divider(),
              _link("Privacy and cookies", Icons.lock_outline_rounded, () => _open("/legal/privacy")),
            ],
          ),
        ),
        const SizedBox(height: 20),
        OutlinedButton.icon(
          onPressed: widget.onSignOut,
          icon: const Icon(Icons.logout_rounded, size: 18),
          label: const Text("Sign out"),
          style: OutlinedButton.styleFrom(foregroundColor: Inx.red, side: BorderSide(color: Inx.red.withValues(alpha: 0.4))),
        ),
        const SizedBox(height: 18),
        Text(
          "INSTOX 1.0 · fixture market data · not a broker or an adviser.\nResearch is published directly by the Owner Admin and is not independently reviewed.",
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 10.5, color: Inx.muted.withValues(alpha: 0.85), height: 1.5),
        ),
      ],
    );
  }

  Widget _switch(String title, String sub, bool value, ValueChanged<bool> onChange, {bool disabled = false}) {
    return SwitchListTile(
      contentPadding: EdgeInsets.zero,
      value: value,
      onChanged: disabled ? null : onChange,
      activeThumbColor: Inx.green,
      title: Text(title, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700)),
      subtitle: Text(sub, style: const TextStyle(fontSize: 11.5, color: Inx.muted)),
    );
  }

  Widget _link(String title, IconData icon, VoidCallback onTap) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      onTap: onTap,
      leading: Icon(icon, size: 19, color: Inx.muted),
      title: Text(title, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
      trailing: const Icon(Icons.chevron_right_rounded, size: 19, color: Inx.muted),
    );
  }
}
