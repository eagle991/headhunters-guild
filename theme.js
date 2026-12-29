/* The Gaming portal has one fixed palette, identical to the published site palette. */
(function(){
'use strict';
document.documentElement.setAttribute('data-portal-theme','comic-blue');
document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#0b1220');
// Former personal and site palette preferences are deliberately ignored. No polling or writes.
})();
