import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'models.dart';
import 'screens/login.dart';
import 'screens/shell.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Api.i.loadSession();
  runApp(const InstoxApp());
}

class InstoxApp extends StatelessWidget {
  const InstoxApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: "INSTOX",
      debugShowCheckedModeBanner: false,
      theme: Inx.theme(),
      home: const Gate(),
    );
  }
}

/// Holds the session: splash, login, or the signed-in shell.
class Gate extends StatefulWidget {
  const Gate({super.key});

  @override
  State<Gate> createState() => _GateState();
}

class _GateState extends State<Gate> {
  Me? _me;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    Me? me;
    if (Api.i.signedIn) {
      try {
        me = await Api.i.loadMe();
      } on ApiError {
        me = null;
      }
    }
    if (!mounted) return;
    setState(() {
      _me = me;
      _loading = false;
    });
  }

  Future<void> _afterSignIn() async {
    final me = await Api.i.loadMe();
    if (!mounted) return;
    setState(() => _me = me);
  }

  Future<void> _signOut() async {
    final prefs = await SharedPreferences.getInstance();
    final installId = prefs.getString("instox.installId");
    if (installId != null) await Api.i.removeDevice(installId);
    await Api.i.signOut();
    if (!mounted) return;
    setState(() => _me = null);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _Logo(),
              SizedBox(height: 18),
              SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.2)),
            ],
          ),
        ),
      );
    }
    if (_me == null) return LoginScreen(onSignedIn: _afterSignIn);
    return Shell(me: _me!, onSignOut: _signOut);
  }
}

class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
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
      ],
    );
  }
}
