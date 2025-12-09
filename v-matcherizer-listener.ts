import { FASTElement, customElement, html } from '@microsoft/fast-element';
import { VMatch } from './v-match';

const template = html<VMatcherizerListener>`<template></template>`;

@customElement({
  name: 'v-matcherizer-listener',
  template,
  shadowOptions: null
})
export class VMatcherizerListener extends FASTElement {
  private matchHandler: ((event: Event) => void) | null = null;
  private createdMatches = new Set<VMatch>();
  
  connectedCallback(): void {
    super.connectedCallback();
    
    // Find all parent v-selector elements
    this.setupParentListeners();
    
    // Also listen for future v-selector elements added to parents
    this.setupMutationObserver();
  }
  
  disconnectedCallback(): void {
    super.disconnectedCallback();
    
    // Clean up event listeners
    this.removeParentListeners();
    
    // Clean up created match elements
    this.cleanupCreatedMatches();
  }
  
  private setupParentListeners(): void {
    // Walk up the DOM tree to find all v-selector parents
    let parent: HTMLElement | null = this.parentElement;
    
    while (parent) {
      // Check if parent is a v-selector
      if (parent.tagName.toLowerCase() === 'v-selector') {
        this.addMatchListener(parent);
      }
      
      // Also check parent's children for v-selector siblings
      this.setupSiblingListeners(parent);
      
      parent = parent.parentElement;
    }
  }
  
  private setupSiblingListeners(parent: HTMLElement): void {
    // Look for v-selector siblings in the same parent
    const vSelectors = parent.querySelectorAll('v-selector');
    
    for (const vSelector of vSelectors) {
      // vSelector is an Element from querySelectorAll, this is VMatcherizerListener
      // They can't be the same type, so just add the listener
      this.addMatchListener(vSelector as HTMLElement);
    }
  }
  
  private addMatchListener(element: HTMLElement): void {
    if (!this.matchHandler) {
      this.matchHandler = this.handleMatchEvent.bind(this);
    }
    
    element.addEventListener('match', this.matchHandler);
  }
  
  private removeParentListeners(): void {
    if (!this.matchHandler) return;
    
    // Walk up the DOM tree to remove listeners
    let parent: HTMLElement | null = this.parentElement;
    
    while (parent) {
      if (parent.tagName.toLowerCase() === 'v-selector') {
        parent.removeEventListener('match', this.matchHandler);
      }
      
      // Also remove from sibling v-selectors
      const vSelectors = parent.querySelectorAll('v-selector');
      for (const vSelector of vSelectors) {
        vSelector.removeEventListener('match', this.matchHandler);
      }
      
      parent = parent.parentElement;
    }
  }
  
  private setupMutationObserver(): void {
    // Watch for v-selector elements being added to parent
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLElement && node.tagName.toLowerCase() === 'v-selector') {
              this.addMatchListener(node);
            }
          }
        }
      }
    });
    
    // Observe all parent elements
    let parent: HTMLElement | null = this.parentElement;
    while (parent) {
      observer.observe(parent, { childList: true, subtree: false });
      parent = parent.parentElement;
    }
  }
  
  private handleMatchEvent(event: Event): void {
    const customEvent = event as CustomEvent;
    const matchedElement = customEvent.detail as Element;
    
    if (!matchedElement) return;
    
    // Create v-match element on the parent of the v-selector
    const vSelector = event.target as HTMLElement;
    
    // Try to find the most appropriate parent
    let parent = vSelector.parentElement;
    
    // If no direct parent, try to find a reasonable container
    if (!parent) {
      // Look for a common ancestor with the matched element
      parent = this.findCommonContainer(vSelector, matchedElement);
    }
    
    // Fallback to listener's parent
    if (!parent) {
      parent = this.parentElement;
    }
    
    if (parent) {
      this.createMatchElement(parent, matchedElement);
    }
  }
  
  private findCommonContainer(element1: Element, element2: Element): HTMLElement | null {
    // Get all ancestors of element1
    const ancestors1 = new Set<Element>();
    let current: Element | null = element1;
    while (current) {
      ancestors1.add(current);
      current = current.parentElement;
    }
    
    // Find first common ancestor with element2
    current = element2;
    while (current) {
      if (ancestors1.has(current) && current instanceof HTMLElement) {
        return current;
      }
      current = current.parentElement;
    }
    
    return null;
  }
  
  private createMatchElement(parent: HTMLElement, target: Element): void {
    const matchElement = document.createElement('v-match') as VMatch;
    matchElement.target = target;
    
    // Add to parent
    parent.appendChild(matchElement);
    
    // Track created match
    this.createdMatches.add(matchElement);
    
    // Clean up match element when target is removed
    this.setupTargetRemovalObserver(matchElement, target);
  }
  
  private setupTargetRemovalObserver(matchElement: VMatch, target: Element): void {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (const node of mutation.removedNodes) {
            if (node === target) {
              // Target was removed, remove the match element
              matchElement.remove();
              this.createdMatches.delete(matchElement);
              observer.disconnect();
              return;
            }
          }
        }
      }
    });
    
    // Observe the parent of the target
    const targetParent = target.parentElement;
    if (targetParent) {
      observer.observe(targetParent, { childList: true });
    }
    
    // Also clean up if match element itself is removed
    matchElement.addEventListener('disconnected', () => {
      observer.disconnect();
      this.createdMatches.delete(matchElement);
    });
  }
  
  private cleanupCreatedMatches(): void {
    for (const match of this.createdMatches) {
      match.remove();
    }
    this.createdMatches.clear();
  }
  
  // Public API to manually add a match
  addMatch(target: Element, parent?: HTMLElement): VMatch {
    const targetParent = parent || target.parentElement || this.parentElement;
    
    if (!targetParent) {
      throw new Error('No parent element available for match');
    }
    
    const matchElement = document.createElement('v-match') as VMatch;
    matchElement.target = target;
    targetParent.appendChild(matchElement);
    
    this.createdMatches.add(matchElement);
    return matchElement;
  }
  
  // Public API to remove matches by target
  removeMatchesByTarget(target: Element): void {
    const matchesToRemove: VMatch[] = [];
    
    for (const match of this.createdMatches) {
      if (match.target === target) {
        matchesToRemove.push(match);
      }
    }
    
    for (const match of matchesToRemove) {
      match.remove();
      this.createdMatches.delete(match);
    }
  }
  
  // Public API to get all matches for a target
  getMatchesByTarget(target: Element): VMatch[] {
    const matches: VMatch[] = [];
    
    for (const match of this.createdMatches) {
      if (match.target === target) {
        matches.push(match);
      }
    }
    
    return matches;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'v-matcherizer-listener': VMatcherizerListener;
  }
  
  interface Window {
    VMatcherizerListener: typeof VMatcherizerListener;
  }
}

if (typeof window !== 'undefined') {
  window.VMatcherizerListener = VMatcherizerListener;
}