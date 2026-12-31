import { mount } from 'svelte';
import { registerSW } from 'virtual:pwa-register';
import App from './App.svelte';
import './theme.css';

mount(App, { target: document.getElementById('app')! });

if ('serviceWorker' in navigator) {
  registerSW({ immediate: true });
  // Version 1 kept its offline files here. They are not needed any more.
  void caches.delete('pet-passport-v1');
}
