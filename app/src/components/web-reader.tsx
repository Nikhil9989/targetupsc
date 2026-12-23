/**
 * The in-app newspaper reader (Android): a WebView that keeps its cookies, so Nikhil signs in to his
 * Indian Express subscription once and stays signed in. extract() reads the article on screen so it
 * can be mapped to the syllabus; the text is handed back for one call and not stored.
 */
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';

// The package's default type parameter (undefined) collapses its props to never under TS 6; {} keeps them.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
type Web = WebView<{}>;

import { usePalette } from '@/theme/tokens';

export interface Extracted {
  url: string;
  title: string;
  text: string;
}
export interface ReaderHandle {
  extract: () => Promise<Extracted>;
  back: () => void;
  go: (url: string) => void;
}
export interface Nav {
  url: string;
  title: string;
  canGoBack: boolean;
}

/** Article text from the page: the story body's paragraphs, without "also read" links and ad slots. */
export const EXTRACT_JS = `(function(){try{
var sel=['#pcl-full-content','.full-details','.story_details','[itemprop="articleBody"]','.ev-meter-content','article','main'];
var root=null;for(var i=0;i<sel.length&&!root;i++){root=document.querySelector(sel[i]);}
root=root||document.body;
var ps=[].slice.call(root.querySelectorAll('p, h2, h3, li'));
var out=[];var seen={};
ps.forEach(function(p){var t=(p.innerText||'').replace(/\\s+/g,' ').trim();
 if(t.length<40||seen[t])return;if(/^(also read|read more|click here|subscribe|follow us|advertisement|📣)/i.test(t))return;
 seen[t]=1;out.push(t);});
var h=document.querySelector('h1');
window.ReactNativeWebView.postMessage(JSON.stringify({type:'article',url:location.href,title:(h&&h.innerText||document.title||'').trim(),text:out.join('\\n').slice(0,60000)}));
}catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({type:'article',url:location.href,title:document.title,text:''}));}})();true;`;

/**
 * Newspapers are written for white paper, and Indian Express leaves its page background unset: over the app's dark
 * background its black text vanished. The page is held to its light design here; a site's own background still wins.
 */
export const LIGHT_JS = `(function(){try{
var add=function(){var s=document.createElement('style');s.textContent=':root{color-scheme:light only !important}';var r=document.head||document.documentElement;if(r)r.insertBefore(s,r.firstChild);};
if(document.documentElement)add();else document.addEventListener('DOMContentLoaded',add);
}catch(e){}})();true;`;

export const WebReader = forwardRef<ReaderHandle, { url: string; onNav: (n: Nav) => void; onLoaded?: () => void; zoom?: number }>(function WebReader({ url, onNav, onLoaded, zoom }, ref) {
  const p = usePalette();
  const web = useRef<Web>(null);
  const waiting = useRef<((e: Extracted) => void) | null>(null);

  useImperativeHandle(ref, () => ({
    extract: () =>
      new Promise<Extracted>((resolve, reject) => {
        waiting.current = resolve;
        web.current?.injectJavaScript(EXTRACT_JS);
        setTimeout(() => {
          if (waiting.current === resolve) {
            waiting.current = null;
            reject(new Error('The page did not answer. Wait for it to load and try again.'));
          }
        }, 8000);
      }),
    back: () => web.current?.goBack(),
    go: (u: string) => web.current?.injectJavaScript(`location.href=${JSON.stringify(u)};true;`),
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'article' && waiting.current) {
        waiting.current({ url: m.url, title: m.title, text: m.text });
        waiting.current = null;
      }
    } catch {
      /* not ours */
    }
  };

  return (
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    <WebView<{}>
      ref={web}
      source={{ uri: url }}
      style={{ flex: 1, backgroundColor: '#ffffff' }}
      injectedJavaScriptBeforeContentLoaded={LIGHT_JS}
      // Left out at the normal size, so the phone's own font size setting still applies.
      {...(zoom ? { textZoom: zoom } : {})}
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      domStorageEnabled
      javaScriptEnabled
      setSupportMultipleWindows={false}
      allowsBackForwardNavigationGestures
      startInLoadingState
      renderLoading={() => (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' }}>
          <ActivityIndicator color={p.bandBg} />
        </View>
      )}
      onMessage={onMessage}
      onLoadEnd={onLoaded}
      onNavigationStateChange={(s: WebViewNavigation) => onNav({ url: s.url, title: s.title, canGoBack: s.canGoBack })}
    />
  );
});
