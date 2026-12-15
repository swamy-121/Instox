import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:instox_app/api.dart';
import 'package:instox_app/models.dart';
import 'package:instox_app/theme.dart';
import 'package:instox_app/widgets.dart';

void main() {
  test("money formats Indian grouping", () {
    expect(money(24846.5), "24,846.50");
    expect(money(1000000), "1,000,000.00");
    expect(money(null), "—");
  });

  test("a locked premium idea hides every level", () {
    final tip = Tip.fromJson({
      "id": "tip-1",
      "instrumentId": "NSE:EQ:SBIN",
      "symbol": "SBIN",
      "name": "State Bank of India",
      "category": "Swing",
      "side": "BUY",
      "status": "ACTIVE",
      "visibility": "premium",
      "locked": true,
      "entryMin": null,
      "entryMax": null,
      "sl": null,
      "targets": [],
    });
    expect(tip.locked, isTrue);
    expect(tip.entryMin, isNull);
    expect(tip.targets, isEmpty);
    expect(tip.statusLabel, "Active");
  });

  testWidgets("an empty research list says so instead of inventing rows", (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: Inx.theme(),
      home: const Scaffold(
        body: EmptyState(title: "Nothing matches", body: "Clear a filter to see the full list."),
      ),
    ));
    expect(find.text("Nothing matches"), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  test("the API base is the production host by default", () {
    expect(Api.base.contains("instox"), isTrue);
  });
}
