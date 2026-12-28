import { load, type CheerioAPI } from 'cheerio'
import { readFileSync } from 'node:fs'

// The journal's layout is the shared public navigation and footer source.
const shell=load(readFileSync('templates/journal/layout.html','utf8'))
const header=shell('header.header').first()
const footer=shell('footer.footer').first()
const arrow='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>'
const phone='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3H4a2 2 0 0 0-2 2c0 9.4 7.6 17 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z"/><path class="call-waves" d="M15 3a6 6 0 0 1 6 6M15 7a2 2 0 0 1 2 2"/></svg>'
header.addClass('site-header')
footer.addClass('site-footer')
shell('.brand-name .accent').removeClass('accent').addClass('brand-dot')
shell('.brand').attr('href','/')
shell('#workMenu .drop-items a').eq(1).attr('href','/#protocol').find('span').html('How I work<small>Principles and decisions</small>')
shell('#workMenu .drop-end').attr('href','/case-study').html('All case study '+arrow)
shell('#blogMenu .drop-end').attr('href','/blog').html('Browse all articles '+arrow)
shell('#blogMenu .drop-items').append('<a href="/blog?tag=ecommerce#library"><i aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h16l1 13H3L4 8zM8 10V6a4 4 0 0 1 8 0v4"/></svg></i><span>Ecommerce<small>Search visibility for online stores</small></span></a>')
shell('#navlinks .small-only').html('<a class="navlink mobile-call" href="tel:+8801701336464" aria-label="Call Siam Samin">Call Siam '+phone+'</a>')
shell('.nav > .btn').removeAttr('data-project').attr({href:'tel:+8801701336464','aria-label':'Call Siam Samin',title:'Call +880 1701 336464'}).addClass('call-cta').html('<span class="call-label">Let’s talk</span><span class="arrow">'+phone+'</span>')
shell('.footer .foot-col').eq(0).html('<h3>Explore</h3><a href="/">Home</a><a href="/services">Services</a><a href="/case-study">Case studies</a><a href="/blog">Field notes</a><a href="/contact">Contact</a>')
shell('.footer .foot-col').eq(1).html('<h3>About</h3><a href="/about#profile">Professional profile</a><a href="/about#journey">My journey</a><a href="/about#averpeak">Averpeak</a><a href="/about#expertise">Core expertise</a><a href="/#faq">FAQs</a>')
shell('#footerName').attr({href:'/','aria-label':'Siam Samin, home'})
shell('.footer .networks .btn').html('Start a project <span class="arrow">'+arrow+'</span>')

export function sharedChrome($:CheerioAPI,slug:string,customPage=false){
 const originalHeader=$('header.header').first(),originalFooter=$('footer.footer').first()
 const replay=originalFooter.find('#replay').first().toString()
 const h=header.toString(),f=footer.toString()
 if(originalHeader.length)originalHeader.replaceWith(h)
 else $('body').prepend(h)
 if(originalFooter.length)originalFooter.replaceWith(f)
 else $('body').append(f)
 if(replay)$('#motionToggle').before(replay)
 // Preserve the project popup on pages that include it.
 if($('#inquiry').length)$('.site-footer .networks .btn').attr({href:'#inquiry','data-project':'Start a project'})
 const section=slug.startsWith('blog')?'blogMenu':slug.startsWith('case-study')?'workMenu':slug==='services'||slug.startsWith('services/')||slug==='answer-engine-optimization-aeo'?'servicesMenu':slug==='about'?'aboutMenu':''
 $('#navlinks .active').removeClass('active').removeAttr('aria-current')
 if(section)$('#navlinks .navdrop[aria-controls="'+section+'"]').addClass('active')
 else if(slug===''||slug==='contact')$('#navlinks a[href="/'+slug+'"]').first().addClass('active').attr('aria-current','page')
 if(customPage){
  if(!$('meta[name=theme-color]').length)$('head').append('<meta name="theme-color" content="#f7f9f7">')
  if(!$('#cursor').length)$('body').prepend('<div id="cursor" class="cursor-ring" aria-hidden="true"></div>')
  $('body').append('<script src="/static/journal/navigation.js"></script>')
 }
 $('head').append('<link rel="stylesheet" href="/static/shared-chrome.css">')
}
