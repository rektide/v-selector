import { FASTElement, customElement, attr, html } from '@microsoft/fast-element';

const template = html<VMatch>`<template></template>`;

@customElement({
  name: 'v-match',
  template,
  shadowOptions: null
})
export class VMatch extends FASTElement {
  @attr({ attribute: 'target-id' })
  targetId: string | null = null;
  
  private _target: Element | null = null;
  
  get target(): Element | null {
    return this._target;
  }
  
  set target(value: Element | null) {
    this._target = value;
    this.targetId = value?.id || null;
    
    // Update attribute if connected
    if (this.isConnected) {
      if (value?.id) {
        this.setAttribute('target-id', value.id);
      } else {
        this.removeAttribute('target-id');
      }
    }
  }
  
  connectedCallback(): void {
    super.connectedCallback();
    
    // Sync attribute on connection
    if (this._target?.id) {
      this.setAttribute('target-id', this._target.id);
    }
  }
  
  targetIdChanged(oldValue: string | null, newValue: string | null): void {
    // If targetId changes but we have a target, update target's id
    if (this._target && newValue) {
      this._target.id = newValue;
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'v-match': VMatch;
  }
  
  interface Window {
    VMatch: typeof VMatch;
  }
}

if (typeof window !== 'undefined') {
  window.VMatch = VMatch;
}