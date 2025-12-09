import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { VMatcherizerListener } from './v-matcherizer-listener';
import { VMatch } from './v-match';
import { VSelector } from './v-selector';

describe('VMatcherizerListener and VMatch', () => {
  let container: HTMLElement;
  
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  
  afterEach(() => {
    document.body.removeChild(container);
  });
  
  describe('VMatch', () => {
    it('should be registered as a custom element', () => {
      expect(customElements.get('v-match')).toBe(VMatch);
    });
    
    it('should have target and targetId properties', () => {
      const match = new VMatch();
      const target = document.createElement('div');
      target.id = 'test-target';
      
      match.target = target;
      
      expect(match.target).toBe(target);
      expect(match.targetId).toBe('test-target');
    });
    
    it('should update targetId when target changes', () => {
      const match = new VMatch();
      const target1 = document.createElement('div');
      target1.id = 'target-1';
      
      const target2 = document.createElement('div');
      target2.id = 'target-2';
      
      match.target = target1;
      expect(match.targetId).toBe('target-1');
      
      match.target = target2;
      expect(match.targetId).toBe('target-2');
    });
    
    it('should update target id when targetId changes', () => {
      const match = new VMatch();
      const target = document.createElement('div');
      
      match.target = target;
      match.targetId = 'new-id';
      
      expect(target.id).toBe('new-id');
      expect(match.targetId).toBe('new-id');
    });
  });
  
  describe('VMatcherizerListener', () => {
    it('should be registered as a custom element', () => {
      expect(customElements.get('v-matcherizer-listener')).toBe(VMatcherizerListener);
    });
    
    it('should listen to parent v-selector match events', async () => {
      // Create structure: container > v-selector + v-matcherizer-listener
      const vSelector = new VSelector();
      vSelector.selector = '.match-item';
      container.appendChild(vSelector);
      
      const listener = new VMatcherizerListener();
      container.appendChild(listener);
      
      // Add matching element
      const matchedElement = document.createElement('div');
      matchedElement.className = 'match-item';
      matchedElement.id = 'matched-1';
      container.appendChild(matchedElement);
      
      // Trigger match event
      vSelector.dispatchEvent(new CustomEvent('match', {
        detail: matchedElement
      }));
      
      // Wait a bit for event processing
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Check that v-match was created
      const matchElements = container.querySelectorAll('v-match');
      expect(matchElements).toHaveLength(1);
      
      const match = matchElements[0] as VMatch;
      expect(match.target).toBe(matchedElement);
      expect(match.targetId).toBe('matched-1');
      
      // Cleanup
      listener.disconnectedCallback();
    });
    
    it('should create v-match on v-selector parent', async () => {
      // Create nested structure: container > wrapper > v-selector
      // listener is sibling to wrapper
      const wrapper = document.createElement('div');
      wrapper.id = 'wrapper';
      container.appendChild(wrapper);
      
      const vSelector = new VSelector();
      vSelector.selector = '.nested-match';
      wrapper.appendChild(vSelector);
      
      const listener = new VMatcherizerListener();
      container.appendChild(listener); // Sibling to wrapper
      
      // Add matching element
      const matchedElement = document.createElement('span');
      matchedElement.className = 'nested-match';
      matchedElement.id = 'nested-1';
      wrapper.appendChild(matchedElement);
      
      // Trigger match event
      vSelector.dispatchEvent(new CustomEvent('match', {
        detail: matchedElement
      }));
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // v-match should be created on wrapper (v-selector's parent)
      const matchElements = wrapper.querySelectorAll('v-match');
      expect(matchElements).toHaveLength(1);
      
      const match = matchElements[0] as VMatch;
      expect(match.target).toBe(matchedElement);
      
      listener.disconnectedCallback();
    });
    
    it('should handle multiple v-selector parents', async () => {
      // Create multiple v-selectors at different levels
      const vSelector1 = new VSelector();
      vSelector1.selector = '.match-1';
      container.appendChild(vSelector1);
      
      const innerDiv = document.createElement('div');
      innerDiv.id = 'inner';
      container.appendChild(innerDiv);
      
      const vSelector2 = new VSelector();
      vSelector2.selector = '.match-2';
      innerDiv.appendChild(vSelector2);
      
      const listener = new VMatcherizerListener();
      container.appendChild(listener);
      
      // Trigger events from both v-selectors
      const match1 = document.createElement('div');
      match1.className = 'match-1';
      match1.id = 'm1';
      container.appendChild(match1);
      
      const match2 = document.createElement('div');
      match2.className = 'match-2';
      match2.id = 'm2';
      innerDiv.appendChild(match2);
      
      vSelector1.dispatchEvent(new CustomEvent('match', {
        detail: match1
      }));
      
      vSelector2.dispatchEvent(new CustomEvent('match', {
        detail: match2
      }));
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Should have matches in both containers
      // Note: container.querySelectorAll finds ALL matches in container and descendants
      // innerDiv.querySelectorAll finds matches in innerDiv and its descendants
      
      // Count matches directly in container (not in innerDiv)
      let matchesInContainer = 0;
      let matchesInInnerDiv = 0;
      
      const allMatches = container.querySelectorAll('v-match');
      for (const match of allMatches) {
        if (match.parentElement === container) {
          matchesInContainer++;
        } else if (match.parentElement === innerDiv) {
          matchesInInnerDiv++;
        }
      }
      
      expect(matchesInContainer).toBe(1);
      expect(matchesInInnerDiv).toBe(1);
      
      listener.disconnectedCallback();
    });
    
    it('should cleanup match elements when disconnected', async () => {
      const vSelector = new VSelector();
      vSelector.selector = '.cleanup-test';
      container.appendChild(vSelector);
      
      const listener = new VMatcherizerListener();
      container.appendChild(listener);
      
      // Create a match
      const target = document.createElement('div');
      target.className = 'cleanup-test';
      container.appendChild(target);
      
      vSelector.dispatchEvent(new CustomEvent('match', {
        detail: target
      }));
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Should have match element
      expect(container.querySelectorAll('v-match')).toHaveLength(1);
      
      // Disconnect listener
      listener.disconnectedCallback();
      
      // Match elements should be cleaned up
      expect(container.querySelectorAll('v-match')).toHaveLength(0);
    });
    
    it('should provide public API for manual match management', () => {
      const listener = new VMatcherizerListener();
      container.appendChild(listener);
      
      const target = document.createElement('div');
      target.id = 'manual-target';
      container.appendChild(target);
      
      // Manually add match
      const match = listener.addMatch(target, container);
      
      expect(match.target).toBe(target);
      expect(match.targetId).toBe('manual-target');
      expect(container.querySelectorAll('v-match')).toHaveLength(1);
      
      // Get matches by target
      const matches = listener.getMatchesByTarget(target);
      expect(matches).toHaveLength(1);
      expect(matches[0]).toBe(match);
      
      // Remove matches by target
      listener.removeMatchesByTarget(target);
      expect(container.querySelectorAll('v-match')).toHaveLength(0);
      
      listener.disconnectedCallback();
    });
  });
});