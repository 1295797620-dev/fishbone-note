import React from 'react';
import { createRoot } from 'react-dom/client';
import contentStyles from './styles/content.css?inline';
import { App } from './App';

const HOST_ELEMENT_ID = 'fishbone-note-host';

function mountFishboneExtension(): void {
  if (document.getElementById(HOST_ELEMENT_ID)) {
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ELEMENT_ID;
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = '0';
  host.style.height = '0';
  host.style.zIndex = '2147483645';
  document.body.appendChild(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = contentStyles;
  shadowRoot.appendChild(styleEl);

  const mountNode = document.createElement('div');
  mountNode.id = 'fishbone-root';
  shadowRoot.appendChild(mountNode);

  const root = createRoot(mountNode);
  root.render(
    <React.StrictMode>
      <App hostElementId={HOST_ELEMENT_ID} />
    </React.StrictMode>,
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountFishboneExtension, { once: true });
} else {
  mountFishboneExtension();
}
