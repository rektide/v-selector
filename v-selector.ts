import { FASTElement, customElement, attr, html } from '@microsoft/fast-element';
import { signal, effect, batch } from '@preact/signals-core';

type SearchFrom = 'root' | 'node';

class RootObserver {
  private static instance: RootObserver | null = null;
  private static observers = new Map<Document, RootObserver>();
  
  private mutationObserver: MutationObserver;
  private mutationSignal = signal(0);
  private connectedComponents = new Set<VSelector>();
  
  private constructor(private root: Document) {
    this.mutationObserver = new MutationObserver((mutations) => {
      let hasPotentialMatch = false;
      
      for (const mutation of mutations) {
        // Check added nodes
        if (mutation.type === 'childList') {
          for (const node of mutation.addedNodes) {
            if (this.nodeCouldMatch(node)) {
              hasPotentialMatch = true;
              break;
            }
          }
        }
        
        // Check attribute changes on elements
        if (mutation.type === 'attributes' && mutation.target instanceof Element) {
          if (this.elementCouldMatch(mutation.target)) {
            hasPotentialMatch = true;
            break;
          }
        }
        
        // Check character data changes (text nodes)
        if (mutation.type === 'characterData' && mutation.target.parentNode instanceof Element) {
          if (this.elementCouldMatch(mutation.target.parentNode)) {
            hasPotentialMatch = true;
            break;
          }
        }
        
        if (hasPotentialMatch) break;
      }
      
      if (hasPotentialMatch) {
        this.mutationSignal.value++;
      }
    });
    
    this.mutationObserver.observe(root.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    });
  }
  
  private nodeCouldMatch(node: Node): boolean {
    // Check if this node or any descendant could match any component's selector
    for (const component of this.connectedComponents) {
      if (!component.selector) continue;
      
      if (node instanceof Element) {
        // Check the node itself
        if (node.matches(component.selector)) {
          return true;
        }
        // Check if any descendant could match
        if (node.querySelector(component.selector)) {
          return true;
        }
      }
      
      // For text nodes, check parent element
      if (node.parentNode instanceof Element && node.parentNode.matches(component.selector)) {
        return true;
      }
    }
    return false;
  }
  
  private elementCouldMatch(element: Element): boolean {
    // Check if this element could match any component's selector
    for (const component of this.connectedComponents) {
      if (!component.selector) continue;
      
      if (element.matches(component.selector)) {
        return true;
      }
    }
    return false;
  }
  
  static getFor(root: Document): RootObserver {
    if (!this.observers.has(root)) {
      this.observers.set(root, new RootObserver(root));
    }
    return this.observers.get(root)!;
  }
  
  connect(component: VSelector): void {
    this.connectedComponents.add(component);
  }
  
  disconnect(component: VSelector): void {
    this.connectedComponents.delete(component);
    if (this.connectedComponents.size === 0) {
      this.mutationObserver.disconnect();
      RootObserver.observers.delete(this.root);
    }
  }
  
  get signal() {
    return this.mutationSignal;
  }
}

const template = html<VSelector>`<template></template>`;

@customElement({
  name: 'v-selector',
  template,
  shadowOptions: null
})
export class VSelector extends FASTElement {
  @attr({ attribute: 'search-from' })
  searchFrom: SearchFrom = 'root';
  
  @attr({ attribute: 'selector' })
  selector: string = '';
  
  private rootObserver: RootObserver | null = null;
  private nodeObserver: MutationObserver | null = null;
  private nodeSignal = signal(0);
  private matchesCache = new Set<Element>();
  private _componentConnected = false;
  
  private get searchRoot(): Document | Element {
    return this.searchFrom === 'root' ? document : this;
  }
  
  private get currentSignal() {
    return this.searchFrom === 'root' 
      ? this.rootObserver?.signal 
      : this.nodeSignal;
  }
  
  private nodeCouldMatch(node: Node): boolean {
    if (!this.selector) return false;
    
    if (node instanceof Element) {
      // Check the node itself
      if (node.matches(this.selector)) {
        return true;
      }
      // Check if any descendant could match
      if (node.querySelector(this.selector)) {
        return true;
      }
    }
    
    // For text nodes, check parent element
    if (node.parentNode instanceof Element && node.parentNode.matches(this.selector)) {
      return true;
    }
    
    return false;
  }
  
  private elementCouldMatch(element: Element): boolean {
    if (!this.selector) return false;
    return element.matches(this.selector);
  }
  
  private updateMatches(): void {
    if (!this.selector) return;
    
    const root = this.searchRoot;
    const currentMatches = root.querySelectorAll(this.selector);
    const newMatches = new Set<Element>();
    
    // Find new matches
    for (const match of currentMatches) {
      if (!this.matchesCache.has(match)) {
        newMatches.add(match);
      }
    }
    
    // Update cache with all current matches
    this.matchesCache.clear();
    for (const match of currentMatches) {
      this.matchesCache.add(match);
    }
    
    // Emit events for new matches
    for (const match of newMatches) {
      this.$emit('match', { detail: match });
    }
  }
  
  async *queryMatches(): AsyncGenerator<Element, void, unknown> {
    if (!this.selector) return;
    
    const root = this.searchRoot;
    
    // Yield initial matches
    const initialMatches = root.querySelectorAll(this.selector);
    for (const match of initialMatches) {
      this.matchesCache.add(match);
      yield match;
    }
    
    const signal = this.currentSignal;
    if (!signal) return;
    
    // Track if we should continue
    let shouldContinue = true;
    
    // Cleanup function
    const cleanup = () => {
      shouldContinue = false;
    };
    
    // Add cleanup to component
    this.addEventListener('disconnect', cleanup);
    
    try {
      while (shouldContinue && this._componentConnected) {
        // Wait for signal change
        await new Promise<void>((resolve) => {
          const dispose = effect(() => {
            // Read signal to create dependency
            const currentValue = signal.value;
            
            // Schedule cleanup and resolve on next tick
            queueMicrotask(() => {
              dispose();
              resolve();
            });
          });
        });
        
        if (!shouldContinue || !this._componentConnected) break;
        
        // Update matches and yield new ones
        this.updateMatches();
        
        const currentMatches = root.querySelectorAll(this.selector);
        for (const match of currentMatches) {
          if (!this.matchesCache.has(match)) {
            this.matchesCache.add(match);
            yield match;
          }
        }
      }
    } finally {
      // Cleanup
      this.removeEventListener('disconnect', cleanup);
    }
  }
  
  connectedCallback(): void {
    super.connectedCallback();
    this._componentConnected = true;
    
    if (this.searchFrom === 'root') {
      this.rootObserver = RootObserver.getFor(document);
      this.rootObserver.connect(this);
    } else {
      this.nodeObserver = new MutationObserver((mutations) => {
        let hasPotentialMatch = false;
        
        for (const mutation of mutations) {
          // Check added nodes
          if (mutation.type === 'childList') {
            for (const node of mutation.addedNodes) {
              if (this.nodeCouldMatch(node)) {
                hasPotentialMatch = true;
                break;
              }
            }
          }
          
          // Check attribute changes on elements
          if (mutation.type === 'attributes' && mutation.target instanceof Element) {
            if (this.elementCouldMatch(mutation.target)) {
              hasPotentialMatch = true;
              break;
            }
          }
          
          // Check character data changes (text nodes)
          if (mutation.type === 'characterData' && mutation.target.parentNode instanceof Element) {
            if (this.elementCouldMatch(mutation.target.parentNode)) {
              hasPotentialMatch = true;
              break;
            }
          }
          
          if (hasPotentialMatch) break;
        }
        
        if (hasPotentialMatch) {
          this.nodeSignal.value++;
        }
      });
      
      this.nodeObserver.observe(this, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true
      });
    }
    
    this.updateMatches();
  }
  
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._componentConnected = false;
    
    // Notify any active generators
    this.dispatchEvent(new CustomEvent('disconnect'));
    
    if (this.searchFrom === 'root' && this.rootObserver) {
      this.rootObserver.disconnect(this);
      this.rootObserver = null;
    } else if (this.nodeObserver) {
      this.nodeObserver.disconnect();
      this.nodeObserver = null;
    }
    
    this.matchesCache.clear();
  }
  
  searchFromChanged(oldValue: SearchFrom, newValue: SearchFrom): void {
    if (!this._componentConnected) return;
    
    this.disconnectedCallback();
    this.connectedCallback();
  }
  
  selectorChanged(oldValue: string, newValue: string): void {
    if (!this._componentConnected) return;
    
    batch(() => {
      this.matchesCache.clear();
      this.updateMatches();
      
      if (this.searchFrom === 'root' && this.rootObserver) {
        this.rootObserver.signal.value++;
      } else {
        this.nodeSignal.value++;
      }
    });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'v-selector': VSelector;
  }
  
  interface Window {
    VSelector: typeof VSelector;
  }
}

if (typeof window !== 'undefined') {
  window.VSelector = VSelector;
}