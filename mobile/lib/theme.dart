import 'dart:ui' show FontFeature;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// INSTOX mobile theme. Light, calm and high contrast, with one green accent and a gold premium mark.
class Inx {
  static const bg = Color(0xFFF4F6FB);
  static const surface = Color(0xFFFFFFFF);
  static const surface2 = Color(0xFFEDF1F7);
  static const line = Color(0xFFDCE3EE);
  static const text = Color(0xFF0E1B2C);
  static const muted = Color(0xFF5B6B82);
  static const green = Color(0xFF0B8A4C);
  static const greenDeep = Color(0xFF076B3A);
  static const red = Color(0xFFD23C3C);
  static const amber = Color(0xFFB26B00);
  static const gold = Color(0xFF9A6B12);
  static const blue = Color(0xFF2563EB);
  static const onGreen = Color(0xFFFFFFFF);

  static const radius = 18.0;

  static ThemeData theme() {
    final base = ThemeData.light(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: bg,
      colorScheme: base.colorScheme.copyWith(
        brightness: Brightness.light,
        primary: green,
        onPrimary: Colors.white,
        secondary: gold,
        onSecondary: Colors.white,
        surface: surface,
        onSurface: text,
        error: red,
        outline: line,
      ),
      textTheme: base.textTheme.apply(bodyColor: text, displayColor: text).copyWith(
            displaySmall: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.8, height: 1.1, color: text),
            headlineSmall: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800, letterSpacing: -0.4, color: text),
            titleMedium: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: text),
            bodyMedium: const TextStyle(fontSize: 14, height: 1.45, color: text),
            bodySmall: const TextStyle(fontSize: 12.5, height: 1.4, color: muted),
            labelLarge: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: text),
          ),
      iconTheme: const IconThemeData(color: text),
      appBarTheme: const AppBarTheme(
        backgroundColor: bg,
        foregroundColor: text,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        systemOverlayStyle: SystemUiOverlayStyle.dark,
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
          foregroundColor: Colors.white,
          disabledBackgroundColor: line,
          disabledForegroundColor: muted,
          minimumSize: const Size.fromHeight(52),
          textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: text,
          backgroundColor: surface,
          side: const BorderSide(color: line),
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: green, textStyle: const TextStyle(fontWeight: FontWeight.w700)),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: surface,
        selectedColor: green.withValues(alpha: 0.12),
        labelStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: text),
        secondaryLabelStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: greenDeep),
        side: const BorderSide(color: line),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: const Color(0xFF13233A),
        contentTextStyle: const TextStyle(color: Colors.white, fontSize: 13.5),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        backgroundColor: surface,
        selectedItemColor: green,
        unselectedItemColor: muted,
        type: BottomNavigationBarType.fixed,
        elevation: 0,
        showUnselectedLabels: true,
        selectedLabelStyle: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700),
        unselectedLabelStyle: TextStyle(fontSize: 10.5),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        titleTextStyle: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: text),
        contentTextStyle: const TextStyle(fontSize: 13.5, height: 1.4, color: muted),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((states) => states.contains(WidgetState.selected) ? green : null),
        trackColor: WidgetStateProperty.resolveWith((states) => states.contains(WidgetState.selected) ? green.withValues(alpha: 0.35) : null),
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
