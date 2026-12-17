// Minimal replacements for jQuery UI's $.fn.draggable and $.fn.droppable,
// supporting just the options used by the issues panel.
(function($) {
  'use strict';

  var NS = '.issuesPanelDraggable';
  var DRAGGABLE_KEY = 'issuesPanelDraggable';
  var DROPPABLE_KEY = 'issuesPanelDroppable';
  var DRAGGING_KEY = 'issuesPanelDragging';
  var IGNORED_ELEMENTS = 'input, textarea, button, select, option';
  var droppables = [];
  var active = null;

  function scrollParent(element) {
    for (var node = element.parentElement; node; node = node.parentElement) {
      if (/auto|scroll|overlay/.test(getComputedStyle(node).overflowX)) { return node; }
    }
    return null;
  }

  function track($element, down) {
    var element = $element[0];
    var options = $element.data(DRAGGABLE_KEY);
    var scroller = scrollParent(element);
    var x = down.clientX, y = down.clientY, lastEvent = down;
    var started = false, moved = false, frame = null, target = null;
    var origin, rect, bounds, previousOpacity, candidates;
    var scroll0 = scrollPosition();

    function scrollPosition() {
      return { x: window.pageXOffset + (scroller ? scroller.scrollLeft : 0), y: window.pageYOffset };
    }

    function begin(event) {
      started = true;
      $element.data(DRAGGING_KEY, true);
      rect = element.getBoundingClientRect();
      origin = { left: parseFloat($element.css('left')) || 0, top: parseFloat($element.css('top')) || 0 };
      previousOpacity = element.style.opacity;
      bounds = containmentBounds();
      droppables = droppables.filter(function(d) { return document.contains(d); });
      candidates = droppables.filter(function(d) {
        var accept = $(d).data(DROPPABLE_KEY).accept;
        return !accept || $element.is(accept);
      });
      if (options.opacity) { $element.css('opacity', options.opacity); }
      if (options.start) { options.start.call(element, event, ui()); }
    }

    function containmentBounds() {
      var $container = options.containment ? $(options.containment).first() : $();
      if (!$container.length) { return null; }
      var box = $container[0].getBoundingClientRect();
      var style = getComputedStyle($container[0]);
      var margins = getComputedStyle(element);
      // The margin box of the card is kept inside the content box of the container
      var inset = function(side) {
        return parseFloat(style['border' + side + 'Width']) + parseFloat(style['padding' + side]) +
          parseFloat(margins['margin' + side]);
      };
      return {
        minX: box.left + inset('Left') - rect.left, maxX: box.right - inset('Right') - rect.right,
        minY: box.top + inset('Top') - rect.top, maxY: box.bottom - inset('Bottom') - rect.bottom
      };
    }

    // Snaps the edges of the card to the same edges of nearby elements (snapMode "inner")
    function snap(dx, dy, scrolled) {
      var left = rect.left + dx - scrolled.x, top = rect.top + dy - scrolled.y;
      var right = left + rect.width, bottom = top + rect.height;
      var tolerance = options.snapTolerance;
      var snappedX = dx, snappedY = dy;
      var items = $(options.snap).not(element).get();
      // Like jQuery UI, the elements are checked from the last one, so the first one wins
      for (var i = items.length - 1; i >= 0; i--) {
        var s = items[i].getBoundingClientRect();
        if (right < s.left - tolerance || left > s.right + tolerance ||
            bottom < s.top - tolerance || top > s.bottom + tolerance) { continue; }
        if (Math.abs(s.top - top) <= tolerance) { snappedY = dy + s.top - top; }
        if (Math.abs(s.bottom - bottom) <= tolerance) { snappedY = dy + s.bottom - bottom; }
        if (Math.abs(s.left - left) <= tolerance) { snappedX = dx + s.left - left; }
        if (Math.abs(s.right - right) <= tolerance) { snappedX = dx + s.right - right; }
      }
      return { x: snappedX, y: snappedY };
    }

    // Returns the first accepted droppable whose area contains the center of the card
    function findTarget() {
      var r = element.getBoundingClientRect();
      var centerX = r.left + r.width / 2, centerY = r.top + r.height / 2;
      return candidates.find(function(d) {
        var b = d.getBoundingClientRect();
        return b.width > 0 && b.height > 0 &&
          b.left < centerX && centerX < b.right && b.top < centerY && centerY < b.bottom;
      }) || null;
    }

    function ui() {
      return { draggable: $element };
    }

    function update(event) {
      lastEvent = event;
      if (!started) {
        if (Math.max(Math.abs(x - down.clientX), Math.abs(y - down.clientY)) < options.distance) { return; }
        begin(event);
      }
      var s = scrollPosition();
      var scrolled = { x: s.x - scroll0.x, y: s.y - scroll0.y };
      var dx = x - down.clientX + scrolled.x, dy = y - down.clientY + scrolled.y;
      if (bounds) {
        dx = Math.min(Math.max(dx, bounds.minX), bounds.maxX);
        dy = Math.min(Math.max(dy, bounds.minY), bounds.maxY);
      }
      if (options.snap) {
        var snapped = snap(dx, dy, scrolled);
        dx = snapped.x;
        dy = snapped.y;
      }
      element.style.left = (origin.left + dx) + 'px';
      element.style.top = (origin.top + dy) + 'px';

      var previousTarget = target;
      target = findTarget();
      if (target !== previousTarget) {
        setHover(previousTarget, false);
        setHover(target, true);
      }
      if (options.drag) { options.drag.call(element, event, ui()); }
      autoScroll();
    }

    function setHover(droppable, on) {
      var hoverClass = droppable && $(droppable).data(DROPPABLE_KEY).hoverClass;
      if (hoverClass) { $(droppable).toggleClass(hoverClass, on); }
    }

    // Keeps scrolling while the pointer stays near the edges, even if it does not move
    function autoScroll() {
      if (frame) { return; }
      frame = requestAnimationFrame(function() {
        frame = null;
        var sensitivity = options.scrollSensitivity, speed = options.scrollSpeed;
        var dx = 0, dy = 0;
        if (scroller) {
          var box = scroller.getBoundingClientRect();
          if (x < box.left + sensitivity) { dx = -speed; }
          else if (x > Math.min(box.right, window.innerWidth) - sensitivity) { dx = speed; }
        }
        if (y < sensitivity) { dy = -speed; }
        else if (y > window.innerHeight - sensitivity) { dy = speed; }
        if (!dx && !dy) { return; }
        var before = scrollPosition();
        if (dx) { scroller.scrollLeft += dx; }
        window.scrollBy(0, dy);
        var after = scrollPosition();
        // Stop looping when nothing could be scrolled; the next mousemove restarts it
        if (after.x !== before.x || after.y !== before.y) { update(lastEvent); }
      });
    }

    function finish() {
      element.style.opacity = previousOpacity;
      $element.removeData(DRAGGING_KEY);
      if (options.stop) { options.stop.call(element, lastEvent, ui()); }
    }

    function release(event) {
      active = null;
      $(document).off(NS);
      $(window).off(NS);
      cancelAnimationFrame(frame);
      if (!started) { return; }

      // Do not follow the link of the card that was dragged
      var swallowClick = function(e) { e.stopPropagation(); e.preventDefault(); };
      document.addEventListener('click', swallowClick, true);
      setTimeout(function() { document.removeEventListener('click', swallowClick, true); });

      lastEvent = event;
      setHover(target, false);
      // The drop callback runs before revert is evaluated
      if (target) {
        var drop = $(target).data(DROPPABLE_KEY).drop;
        if (drop) { drop.call(target, event, ui()); }
      }
      var revert = typeof options.revert === 'function' ? options.revert.call(element, target ? $(target) : false) : options.revert;
      if (revert) {
        $element.animate({ left: origin.left, top: origin.top }, options.revertDuration, finish);
      } else {
        finish();
      }
    }

    active = release;
    $(document)
      .on('mousemove' + NS, function(e) {
        // Like jQuery UI, a mousemove without a pressed button means that the mouseup was missed
        if (moved && !e.which) { release(e); return; }
        if (e.which) { moved = true; }
        x = e.clientX;
        y = e.clientY;
        update(e);
      })
      .on('mouseup' + NS, release);
    // The mouseup is missed while the window is inactive, so stop scrolling with the last position
    $(window).on('blur' + NS, function() {
      cancelAnimationFrame(frame);
      frame = null;
    });
  }

  $.fn.droppable = function(options) {
    return this.each(function() {
      if (droppables.indexOf(this) < 0) { droppables.push(this); }
      $(this).data(DROPPABLE_KEY, $.extend($(this).data(DROPPABLE_KEY), options));
    });
  };

  $.fn.draggable = function(options) {
    return this.each(function() {
      var $element = $(this);
      var initialized = !!$element.data(DRAGGABLE_KEY);
      $element.data(DRAGGABLE_KEY, $.extend({
        distance: 1, snapTolerance: 20, revertDuration: 500,
        scrollSensitivity: 20, scrollSpeed: 20
      }, $element.data(DRAGGABLE_KEY), options));
      if (initialized) { return; }

      if ($element.css('position') === 'static') { $element.css('position', 'relative'); }
      $element.on('mousedown' + NS, function(e) {
        // Like jQuery UI, ignore any button pressed during a drag
        if (active) { return; }
        // A card cannot be dragged again until it has finished moving back
        if (e.which !== 1 || $element.data(DRAGGING_KEY) ||
            $(e.target).closest(IGNORED_ELEMENTS).length) { return; }
        // Prevents text selection and the native drag of links
        e.preventDefault();
        track($element, e);
      });
    });
  };
})(jQuery);
