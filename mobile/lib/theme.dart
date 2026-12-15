import 'dart:ui' show FontFeature;

import 'package:flutter/material.dart';

/// INSTOX mobile theme. Dark, calm and high contrast, with one green accent and a gold premium mark.
class Inx {
  static const bg = Color(0xFF080D16);
  static const surface = Color(0xFF111A29);
  static const surface2 = Color(0xFF172234);
  static const line = Color(0xFF22304A);
  static const text = Color(0xFFF2F6FC);
  static const muted = Color(0xFF93A2BC);
  static const green = Color(0xFF2BD576);
  static const greenDeep = Color(0xFF0E7A45);
  static const red = Color(0xFFFF6B6B);
  static const amber = Color(0xFFFFC24B);
  static const gold = Color(0xFFE8C36A);
  static const blue = Color(0xFF6AA6FF);

  static const radius = 18.0;

  static ThemeData theme() {
    final base = ThemeData.dark(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: bg,
      colorScheme: base.colorScheme.copyWith(
        primary: green,
        secondary: gold,
        surface: surface,
        error: red,
      ),
      textTheme: base.textTheme.apply(bodyColor: text, displayColor: text).copyWith(
            displaySmall: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.8, height: 1.1),
            headlineSmall: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, letterSpacing: -0.4),
            titleMedium: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            bodyMedium: const TextStyle(fontSize: 14, height: 1.45),
            bodySmall: const TextStyle(fontSize: 12.5, height: 1.4, color: muted),
            labelLarge: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
          ),
      appBarTheme: const AppBarTheme(
        backgroundColor: bg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: text, letterSpacing: -0.2),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(radius), side: const BorderSide(color: line)),
      ),
      dividerTheme: const DividerThemeData(color: line, thickness: 1, space: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface2,
        hintStyle: const TextStyle(color: muted),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: line)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: line)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: green, width: 1.4)),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: green,
          foregroundColor: const Color(0xFF04150C),
          minimumSize: const Size.fromHeight(52),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: text,
          side: const BorderSide(color: line),
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: surface2,
        selectedColor: green.withValues(alpha: 0.16),
        side: const BorderSide(color: line),
        labelStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: surface2,
        contentTextStyle: const TextStyle(color: text),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        backgroundColor: surface,
        selectedItemColor: green,
        unselectedItemColor: muted,
        type: BottomNavigationBarType.fixed,
        showUnselectedLabels: true,
        selectedLabelStyle: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
        unselectedLabelStyle: TextStyle(fontSize: 11),
      ),
    );
  }
}

/// Small text helpers used across screens.
TextStyle mono(double size, {Color color = Inx.text, FontWeight weight = FontWeight.w700}) =>
    TextStyle(fontSize: size, color: color, fontWeight: weight, fontFeatures: const [FontFeature.tabularFigures()], letterSpacing: -0.2);

String money(num? v) {
  if (v == null) return "—";
  final s = v.toStringAsFixed(2);
  final parts = s.split(".");
  final intPart = parts[0];
  final buf = StringBuffer();
  for (var i = 0; i < intPart.length; i++) {
    if (i > 0 && (intPart.length - i) % 3 == 0) buf.write(",");
    buf.write(intPart[i]);
  }
  return "${buf.toString()}.${parts[1]}";
}

String shortDate(String? iso) {
  if (iso == null) return "—";
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return "—";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return "${d.day} ${months[d.month - 1]}";
}

String timeAgo(String? iso) {
  if (iso == null) return "";
  final d = DateTime.tryParse(iso);
  if (d == null) return "";
  final diff = DateTime.now().difference(d.toLocal());
  if (diff.inMinutes < 1) return "just now";
  if (diff.inMinutes < 60) return "${diff.inMinutes}m ago";
  if (diff.inHours < 24) return "${diff.inHours}h ago";
  if (diff.inDays < 7) return "${diff.inDays}d ago";
  return shortDate(iso);
}
