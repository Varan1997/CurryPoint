import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../utils/theme';

// Razorpay checkout rendered inside a WebView.
// Works in Expo Go (no native module / rebuild needed) and on web.
const buildHtml = (options, background) => {
  const { handler, modal, ...clean } = options || {};
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
  html, body { margin:0; padding:0; height:100%; background:${background}; font-family: sans-serif; }
  #status { height:100%; display:flex; align-items:center; justify-content:center; color:#888; font-size:14px; }
</style>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
<div id="status">Loading secure checkout…</div>
<script>
function send(type, payload) {
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload }));
  }
}
try {
  var opts = ${JSON.stringify(clean)};
  opts.handler = function (response) { send('success', response); };
  opts.modal = { ondismiss: function () { send('cancel'); } };
  var rzp = new Razorpay(opts);
  rzp.on('payment.failed', function (resp) { send('failed', resp && resp.error); });
  document.getElementById('status').style.display = 'none';
  rzp.open();
} catch (e) {
  send('error', { description: String((e && e.message) || e) });
}
</script>
</body>
</html>`;
};

export default function RazorpayCheckout({ options, onResult }) {
  const { colors } = useTheme();
  const html = useMemo(
    () => buildHtml(options, colors.background),
    [options, colors.background]
  );

  const handleMessage = (event) => {
    try {
      onResult(JSON.parse(event.nativeEvent.data));
    } catch {
      onResult({ type: 'error', payload: { description: 'Invalid checkout response' } });
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        source={{ html }}
        style={styles.webview}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  webview: { flex: 1, backgroundColor: 'transparent' },
});
