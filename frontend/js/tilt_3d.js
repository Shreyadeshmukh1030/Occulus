/**
 * OCCULUS — 3D Perspective Tilt & Lighting Engine
 * Adds smooth 3D parallax tilt and ambient lighting reflections across cards and interactive modules.
 */

const Occulus3DTilt = {
  init() {
    const selector = '.metric-card, .occulus-feature-card, .tilt-3d, .kpi-card';
    
    document.querySelectorAll(selector).forEach(card => {
      this.attachTilt(card);
    });

    // MutationObserver to attach to dynamically inserted cards
    const observer = new MutationObserver((mutations) => {
      mutations.forEach(m => {
        m.addedNodes.forEach(node => {
          if (node.nodeType === 1) {
            if (node.matches && node.matches(selector)) {
              this.attachTilt(node);
            }
            if (node.querySelectorAll) {
              node.querySelectorAll(selector).forEach(c => this.attachTilt(c));
            }
          }
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  },

  attachTilt(el) {
    if (el._has3DTilt) return;
    el._has3DTilt = true;

    el.style.transition = 'transform 0.15s ease-out, box-shadow 0.2s ease-out';
    el.style.transformStyle = 'preserve-3d';

    let bounds;

    const onMouseEnter = () => {
      bounds = el.getBoundingClientRect();
    };

    const onMouseMove = (e) => {
      if (!bounds) bounds = el.getBoundingClientRect();
      const mouseX = e.clientX - bounds.left;
      const mouseY = e.clientY - bounds.top;

      const xPct = (mouseX / bounds.width) - 0.5;
      const yPct = (mouseY / bounds.height) - 0.5;

      const maxTilt = 8; // degrees
      const rotX = -yPct * maxTilt;
      const rotY = xPct * maxTilt;

      el.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
      el.style.boxShadow = `${-rotY * 2}px ${rotX * 2 + 10}px 24px rgba(2, 132, 199, 0.12)`;
    };

    const onMouseLeave = () => {
      el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
      el.style.boxShadow = '';
      bounds = null;
    };

    el.addEventListener('mouseenter', onMouseEnter);
    el.addEventListener('mousemove', onMouseMove);
    el.addEventListener('mouseleave', onMouseLeave);
  }
};

window.Occulus3DTilt = Occulus3DTilt;

document.addEventListener('DOMContentLoaded', () => {
  Occulus3DTilt.init();
});
