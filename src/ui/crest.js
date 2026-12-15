// Eight nested engraved panels, each occupying forty degrees of the seal.
const panel=`<path d="M-12-38Q0-42 12-38L9-30Q0-33-9-30ZM0-37L1.9-34.3 0-32-1.9-34.3Z" fill-rule="evenodd" fill="currentColor"/>
<path d="M-14.5-40Q0-45 14.5-40M-8.5-27Q0-29.8 8.5-27" fill="none" stroke="currentColor" stroke-width=".64"/>`
export const crest=`<svg class="crest" viewBox="-54 -55 108 110" aria-hidden="true">
${Array.from({length:9},(_,i)=>'<g '+(!i?'class="ninth" ':'')+'transform="rotate('+(i*40)+')">'+panel+'</g>').join('')}
<g fill="none" stroke="currentColor" stroke-width=".82">
<path d="M15-43A45.5 45.5 0 1 1-15-43M0-26C-3-1-9 2-21-11C-18 4-8 11-4 11L0 26 4 11C8 11 18 4 21-11C9 2 3-1 0-26ZM0-13L-3 4 0 11 3 4Z"/>
<path d="M-20-8Q-9 6 0 6Q9 6 20-8M-12 12Q0 18 12 12M0-31V-50M-5-42H5"/>
</g><path fill="currentColor" d="M0-52L2.2-44 0-39-2.2-44ZM0 40L2.2 46 0 51-2.2 46Z"/></svg>`
