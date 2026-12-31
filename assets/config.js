/* Public configuration only. No OAuth secret, sheet ID, session or private data. */
window.GSAS_CONFIG=Object.freeze({
  release:'1.2.0-pages',
  rpcEnabled:false,
  rpcUrl:null,
  ...(window.location?.hash==='#oauth-test'?{
    release:'1.2.0-oauth-test',
    rpcEnabled:true,
    rpcUrl:'https://script.google.com/macros/s/AKfycbzr3ZdUowKqEFuVGpb2kYDJ35-SqBu6yeERSV9ZfIqk5w3to-_7T_I1ZsY5iZLpqk2fgw/exec'
  }:{}),
  // Existing owner-only formal endpoint, not the isolated test database.
  adminUrl:'https://script.google.com/macros/s/AKfycbycExq-uhlO5qYKlzbGVMgw14HDiFxxS-nihp25tYfqF3_UBoq_Ic29n3mM_FnSwURk3g/exec'
});
