import { registerRootComponent } from 'expo';
import App from './App';

// Only import gesture handler on native platforms
if (!process.env.EXPO_PUBLIC_WEB) {
  require('react-native-gesture-handler');
}

registerRootComponent(App);
