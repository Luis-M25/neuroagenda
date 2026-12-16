import { escaparHtml, html } from './html';

describe('plantilla html', () => {
  it('escapa los caracteres con significado en HTML', () => {
    expect(escaparHtml(`<script>alert("x")</script> & 'y'`))
      .toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;');
  });

  it('escapa cada valor interpolado y deja intacto el HTML de la plantilla', () => {
    const paciente = '<img src=x onerror=alert(1)>';
    expect(html`<p><strong>${paciente}</strong></p>`.toString())
      .toBe('<p><strong>&lt;img src=x onerror=alert(1)&gt;</strong></p>');
  });

  it('no escapa dos veces un fragmento creado con la misma plantilla', () => {
    const nota = 'FC < 100';
    const fragmento = html`<p>${nota}</p>`;
    expect(html`<div>${fragmento}</div>`.toString()).toBe('<div><p>FC &lt; 100</p></div>');
  });

  it('convierte números y omite valores vacíos', () => {
    expect(html`${5}|${null}|${undefined}|${''}`.toString()).toBe('5|||');
  });
});
