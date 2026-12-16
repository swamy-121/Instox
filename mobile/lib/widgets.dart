import 'package:flutter/material.dart';

import 'models.dart';
import 'theme.dart';

class InxCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final Color? color;
  final VoidCallback? onTap;
  const InxCard({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color, this.onTap});

  @override
  Widget build(BuildContext context) {
    final body = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? Inx.surface,
        borderRadius: BorderRadius.circular(Inx.radius),
        border: Border.all(color: Inx.line),
      ),
      child: child,
    );
    if (onTap == null) return body;
    return InkWell(borderRadius: BorderRadius.circular(Inx.radius), onTap: onTap, child: body);
  }
}

class Pill extends StatelessWidget {
  final String label;
  final Color color;
  final IconData? icon;
  final bool solid;
  const Pill(this.label, {super.key, this.color = Inx.muted, this.icon, this.solid = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: solid ? color : color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: solid ? 1 : 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: 11, color: solid ? Colors.white : color), const SizedBox(width: 4)],
          Text(
            label,
            style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, letterSpacing: 0.2, color: solid ? Colors.white : color),
          ),
        ],
      ),
    );
  }
}

Color sideColor(String side) => side == "BUY" ? Inx.green : Inx.red;

Color statusColor(String status) {
  switch (status) {
    case "PUBLISHED_WAIT_ENTRY":
      return Inx.amber;
    case "ACTIVE":
      return Inx.green;
    case "TARGET_1":
    case "TARGET_2":
    case "TARGET_3":
      return Inx.green;
    case "STOPPED":
      return Inx.red;
    case "EXPIRED":
      return Inx.muted;
    default:
      return Inx.blue;
  }
}

class SectionTitle extends StatelessWidget {
  final String title;
  final String? hint;
  final Widget? trailing;
  const SectionTitle(this.title, {super.key, this.hint, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10, top: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: Theme.of(context).textTheme.titleMedium),
                if (hint != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(hint!, style: Theme.of(context).textTheme.bodySmall)),
              ],
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

class LevelGrid extends StatelessWidget {
  final Tip tip;
  const LevelGrid({super.key, required this.tip});

  @override
  Widget build(BuildContext context) {
    if (tip.locked) return const LockedLevels();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _tile(
          "Entry zone",
          "${money(tip.entryMin)} – ${money(tip.entryMax)}",
          Inx.text,
          tone: Inx.blue,
          big: true,
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: _tile("Stop", money(tip.sl), Inx.red, tone: Inx.red),
            ),
            if (tip.ltp != null) ...[
              const SizedBox(width: 8),
              Expanded(
                child: _tile("Now", money(tip.ltp), Inx.text),
              ),
            ],
          ],
        ),
        if (tip.targets.isNotEmpty) ...[
          const SizedBox(height: 8),
          Row(
            children: [
              for (var i = 0; i < tip.targets.length; i++) ...[
                if (i > 0) const SizedBox(width: 8),
                Expanded(child: _tile("Target ${i + 1}", money(tip.targets[i]), Inx.green, tone: Inx.green)),
              ],
            ],
          ),
        ],
      ],
    );
  }

  Widget _tile(String label, String value, Color valueColor, {Color? tone, bool big = false}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      decoration: BoxDecoration(
        color: tone == null ? Inx.surface2 : tone.withValues(alpha: 0.07),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: tone == null ? Inx.line : tone.withValues(alpha: 0.28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label.toUpperCase(),
            style: const TextStyle(fontSize: 9.5, letterSpacing: 0.6, fontWeight: FontWeight.w800, color: Inx.muted),
          ),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(value, style: mono(big ? 19 : 15, color: valueColor, weight: FontWeight.w800), maxLines: 1),
          ),
        ],
      ),
    );
  }
}

class LockedLevels extends StatelessWidget {
  const LockedLevels({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Inx.gold.withValues(alpha: 0.4)),
        gradient: LinearGradient(colors: [Inx.gold.withValues(alpha: 0.1), Inx.surface2]),
      ),
      child: Row(
        children: [
          const Icon(Icons.lock_outline_rounded, color: Inx.gold, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text("Premium levels", style: TextStyle(fontWeight: FontWeight.w800, color: Inx.gold, fontSize: 13)),
                const SizedBox(height: 2),
                Text("Entry, stop and targets are hidden on the server for Free accounts.", style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class IdeaCard extends StatelessWidget {
  final Tip tip;
  final VoidCallback onTap;
  const IdeaCard({super.key, required this.tip, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InxCard(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(tip.symbol, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, letterSpacing: -0.3), maxLines: 1, overflow: TextOverflow.ellipsis),
              ),
              Pill(tip.side, color: sideColor(tip.side), solid: true),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            tip.contract != null ? tip.contract!.line : "${tip.category} · ${tip.name}",
            style: Theme.of(context).textTheme.bodySmall,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Pill(tip.statusLabel, color: statusColor(tip.status)),
              const SizedBox(width: 6),
              Pill(tip.category, color: Inx.blue),
              if (tip.isPremium) ...[const SizedBox(width: 6), const Pill("Premium", color: Inx.gold)],
              const Spacer(),
              Text(timeAgo(tip.publishedAt), style: const TextStyle(fontSize: 11, color: Inx.muted)),
            ],
          ),
          const SizedBox(height: 10),
          if (tip.locked)
            const LockedLevels()
          else
            Row(
              children: [
                Expanded(child: _line("Entry", "${money(tip.entryMin)} – ${money(tip.entryMax)}")),
                Expanded(child: _line("Stop", money(tip.sl), color: Inx.red)),
                Expanded(child: _line("T1", tip.targets.isEmpty ? "—" : money(tip.targets.first), color: Inx.green)),
              ],
            ),
          const SizedBox(height: 8),
          Row(
            children: [
              Icon(tip.trackingMode == "auto" ? Icons.bolt_rounded : Icons.edit_note_rounded, size: 13, color: Inx.muted),
              const SizedBox(width: 4),
              Text(tip.trackingLabel, style: const TextStyle(fontSize: 11, color: Inx.muted)),
              const Spacer(),
              if (tip.ltp != null && !tip.locked) Text("Now ${money(tip.ltp)}", style: mono(12, color: Inx.muted, weight: FontWeight.w600)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _line(String label, String value, {Color color = Inx.text}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label.toUpperCase(), style: const TextStyle(fontSize: 9, letterSpacing: 0.5, fontWeight: FontWeight.w800, color: Inx.muted)),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Text(value, style: mono(12.5, color: color), maxLines: 1),
        ),
      ],
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String body;
  final Widget? action;
  const EmptyState({super.key, this.icon = Icons.inbox_outlined, required this.title, required this.body, this.action});

  @override
  Widget build(BuildContext context) {
    return InxCard(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      child: Column(
        children: [
          Icon(icon, color: Inx.muted, size: 28),
          const SizedBox(height: 10),
          Text(title, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
          const SizedBox(height: 4),
          Text(body, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
          if (action != null) ...[const SizedBox(height: 14), action!],
        ],
      ),
    );
  }
}

class ErrorState extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  const ErrorState({super.key, required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Icons.cloud_off_rounded,
      title: "Could not load",
      body: message,
      action: OutlinedButton(onPressed: onRetry, child: const Text("Try again")),
    );
  }
}

class Loading extends StatelessWidget {
  const Loading({super.key});
  @override
  Widget build(BuildContext context) => const Center(child: Padding(padding: EdgeInsets.all(28), child: CircularProgressIndicator(strokeWidth: 2.4)));
}

/// A soft gradient header used on the home and profile screens.
class GradientHeader extends StatelessWidget {
  final Widget child;
  const GradientHeader({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Inx.line),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFFFFF), Color(0xFFE7F4ED)],
        ),
      ),
      child: child,
    );
  }
}

void toast(BuildContext context, String message) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
}
