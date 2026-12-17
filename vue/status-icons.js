// The original state selects the icon. Only the visible label is translated.
const ring='M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0Z ';
const states={
  'Priority': {tone:'priority', path:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0'},
  'Pending': {tone:'pending', path:ring + 'M12 7v5l3.7 2.1'},
  'In Progress': {tone:'progress', path:'M6 3h12M6 21h12M7 3v3c0 3 2 4 5 6-3 2-5 3-5 6v3M17 3v3c0 3-2 4-5 6 3 2 5 3 5 6v3'},
  'Approved': {tone:'success', path:ring + 'M7.5 12.2L10.5 15.2L16.5 8.9'},
  'Rejected': {tone:'negative', path:ring + 'M8.6 8.6L15.4 15.4M15.4 8.6L8.6 15.4'},
  'Draft': {tone:'neutral', path:'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z M14 3v5h5M9 12h6m-6 4h4'},
  'Submitted': {tone:'sent', path:'m21 3-6 18-4-8-8-4 18-6Zm0 0L11 13'},
  'Completed': {tone:'success', path:'M2 12.4 6.7 17l9-10M10.6 15.7 12 17l10-10'},
  'Auto Accepted': {tone:'automatic', path:'M13.2 2 4 13h7l-.4 9L20 10h-7l.2-8Z'},
  'Paid': {tone:'success', path:'M4 5.5h16a2 2 0 0 1 2 2V10H2V7.5a2 2 0 0 1 2-2ZM2 10v7a2 2 0 0 0 2 2h7m3-3 2.4 2.5L22 13'},
  'Awaiting payment': {tone:'pending', path:'M3 10V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H3Zm0 0v7a2 2 0 0 0 2 2h4m8-5v2.5l1.7 1M22 16.5a5 5 0 1 0-10 0 5 5 0 0 0 10 0Z'},
  Archive: {tone:'neutral', path:'M3 4h18v4H3z M5 8v12h14V8 M10 12h4'},
};
const aliases={Processed:'Completed',Accepted:'Approved',Active:'Approved',Closed:'Approved',Inactive:'Rejected',Suspended:'Rejected',Awaiting:'Awaiting payment',Archived:'Archive'};
function appearance(status) {
  return states[aliases[status] || status] || {tone:'neutral',path:ring};
}

export const StatusIcon={
  props:['status'],
  computed:{path(){return appearance(this.status).path}},
  template:`<svg class="status-icon" :class="{'status-send':status==='Submitted'}"
    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95"
    stroke-linejoin="round" stroke-linecap="round" focusable="false" aria-hidden="true">
    <path :d="path"/>
  </svg>`
};

export const StatusLabel={
  components:{StatusIcon},
  props:['status'],
  computed:{tone(){return appearance(this.status).tone}},
  template:`<span class="badge state-label" :data-tone="tone"><StatusIcon :status="status"/><span>{{status}}</span></span>`
};
