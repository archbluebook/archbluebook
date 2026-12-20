// Fixed catalog: component types, providers, area kinds and status values. The stencils of the palette are in palette.js.
// What is listed here is part of the tool. Everything project-specific lives in the project file.
// Texts follow the language at the time they are read (dictionary namespace "catalog"). Ids and keys are stored in project files and never change.
import { tr, lazyMap, localize } from './i18n.js';

// A text that is missing in a table differs between the languages and comes from the dictionary.
// Names that are the same in every language (AWS, Resource Group, eu-central-1) stay in the table.
const fill = (table, prop, prefix) => localize(Object.fromEntries(Object.entries(table).filter(([, e]) => !(prop in e))), prop, prefix);
export const W = 156, H = 44;   // card size of a component on the canvas

// am: mapping to ArchiMate (element name, layer, glyph). h: block height in the 3D view. label: catalog.type.<id>
export const TYPES = {
  actor:     {icon: 'actor',     cat: 'ext',  am: ['Business Actor', 'biz', 'actor'],          h: 14},
  partner:   {icon: 'partner',   cat: 'ext',  am: ['Business Actor', 'biz', 'actor'],          h: 22},
  waf:       {icon: 'waf',       cat: 'sec',  am: ['Node', 'tech', 'node'],                    h: 32},
  proxy:     {icon: 'proxy',     cat: 'net',  am: ['System Software', 'tech', 'sysw'],         h: 24},
  gateway:   {icon: 'gateway',   cat: 'net',  am: ['System Software', 'tech', 'sysw'],         h: 30},
  lb:        {icon: 'lb',        cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 18},
  service:   {icon: 'service',   cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 26},
  db:        {icon: 'db',        cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 36},
  bucket:    {icon: 'bucket',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  idp:       {icon: 'idp',       cat: 'sec',  am: ['Application Component', 'app', 'appc'],    h: 32},
  directory: {icon: 'directory', cat: 'sec',  am: ['System Software', 'tech', 'sysw'],         h: 30},
  queue:     {icon: 'queue',     cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 20},
  server:    {icon: 'server',    cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 42},
  analytics: {icon: 'analytics', cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 30},
  monitor:   {icon: 'monitor',   cat: 'sec',  am: ['Technology Service', 'tech', 'tsvc'],      h: 24},
  saas:      {icon: 'saas',      cat: 'ext',  am: ['Technology Service', 'tech', 'tsvc'],      h: 20},
  vm:        {icon: 'vm',        cat: 'app',  am: ['Node', 'tech', 'node'],                    h: 38},
  webapp:    {icon: 'webapp',    cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 26},
  function:  {icon: 'function',  cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 18},
  workflow:  {icon: 'workflow',  cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 22},
  ai:        {icon: 'ai',        cat: 'app',  am: ['Technology Service', 'tech', 'tsvc'],      h: 28},
  registry:  {icon: 'registry',  cat: 'app',  am: ['System Software', 'tech', 'sysw'],         h: 24},
  cicd:      {icon: 'cicd',      cat: 'app',  am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  dns:       {icon: 'dns',       cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 16},
  cdn:       {icon: 'cdn',       cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 18},
  vpn:       {icon: 'vpn',       cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 16},
  router:    {icon: 'router',    cat: 'net',  am: ['Node', 'tech', 'node'],                    h: 22},
  cache:     {icon: 'cache',     cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 24},
  storage:   {icon: 'storage',   cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  backup:    {icon: 'backup',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  stream:    {icon: 'stream',    cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 22},
  events:    {icon: 'events',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 18},
  dwh:       {icon: 'dwh',       cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 38},
  lake:      {icon: 'lake',      cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 40},
  etl:       {icon: 'etl',       cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 24},
  search:    {icon: 'search',    cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 26},
  vault:     {icon: 'vault',     cat: 'sec',  am: ['Technology Service', 'tech', 'tsvc'],      h: 26},
  iot:       {icon: 'iot',       cat: 'ext',  am: ['Node', 'tech', 'node'],                    h: 16},
  mail:      {icon: 'mail',      cat: 'ext',  am: ['Technology Service', 'tech', 'tsvc'],      h: 16}
};
localize(TYPES, 'label', 'catalog.type');

// short: abbreviation in the zone header, pt: text color on the provider color
export const PROV = {
  aws: {label: 'AWS', short: 'AWS', pt: '#1A1200'},
  azure: {label: 'Azure', short: 'AZURE', pt: '#FFFFFF'},
  gcp: {label: 'Google Cloud', short: 'GCP', pt: '#FFFFFF'},
  otc: {label: 'Open Telekom Cloud', short: 'OTC', pt: '#FFFFFF'},
  onprem: {short: 'DC', pt: '#FFFFFF'},
  dmz: {label: 'DMZ', short: 'DC', pt: '#FFFFFF'},
  intranet: {label: 'Intranet', short: 'INT', pt: '#FFFFFF'},
  inet: {short: 'EXT', pt: '#10151C'},
  other: {short: 'NET', pt: '#FFFFFF'}
};
fill(PROV, 'label', 'catalog.prov');

// Kinds of areas. Zone and subnet are network segments; group, cluster and namespace only organize.
export const AREA_KIND = lazyMap('catalog.areaKind', ['zone', 'subzone', 'group', 'cluster', 'ns']);

// Roles: what an area is called at a provider. kind defines how it behaves.
// short is the badge in the area header, name the suggestion for a new one, size its size on creation.
// An empty cell is filled from the dictionary: catalog.role.<id>, catalog.roleShort.<id>, catalog.roleName.<id>.
// Only the subnets are network segments: that is where security groups and network ACLs sit. VNet and VPC organize, like subscription or account.
// To treat a whole VNet as a network boundary, draw it as a zone.
export const ROLES = {
  'az-sub':      {kind: 'group',   prov: 'azure', label: 'Subscription',               short: 'SUBSCRIPTION',                          size: [440, 300]},
  'az-region':   {kind: 'group',   prov: 'azure', label: 'Region',                     short: 'REGION',         name: 'West Europe',   size: [400, 270]},
  'az-rg':       {kind: 'group',   prov: 'azure', label: 'Resource Group',             short: 'RESOURCE GROUP',                        size: [380, 250]},
  'az-vnet':     {kind: 'group',   prov: 'azure', label: 'Virtual Network',            short: 'VNET',                                  size: [340, 220]},
  'az-subnet':   {kind: 'subzone', prov: 'azure',                                      short: 'SUBNET',                                size: [260, 160]},
  'az-aks':      {kind: 'cluster', prov: 'azure',                                      short: 'AKS',                                   size: [300, 180]},
  'az-cae':      {kind: 'cluster', prov: 'azure', label: 'Container Apps Environment', short: 'CONTAINER APPS',                        size: [300, 180]},
  'aws-account': {kind: 'group',   prov: 'aws',   label: 'Account',                    short: 'ACCOUNT',                               size: [440, 300]},
  'aws-region':  {kind: 'group',   prov: 'aws',   label: 'Region',                     short: 'REGION',         name: 'eu-central-1',  size: [400, 270]},
  'aws-az':      {kind: 'group',   prov: 'aws',   label: 'Availability Zone',          short: 'AZ',             name: 'eu-central-1a', size: [340, 230]},
  'aws-vpc':     {kind: 'group',   prov: 'aws',   label: 'VPC',                        short: 'VPC',                                   size: [340, 220]},
  'aws-subnet':  {kind: 'subzone', prov: 'aws',   label: 'Subnet',                     short: 'SUBNET',                                size: [260, 160]},
  'aws-eks':     {kind: 'cluster', prov: 'aws',                                        short: 'EKS',                                   size: [300, 180]},
  'aws-ecs':     {kind: 'cluster', prov: 'aws',                                        short: 'ECS',                                   size: [300, 180]},
  'gcp-folder':  {kind: 'group',   prov: 'gcp',                                                                                        size: [460, 320]},
  'gcp-project': {kind: 'group',   prov: 'gcp',                                                                                        size: [440, 300]},
  'gcp-region':  {kind: 'group',   prov: 'gcp',   label: 'Region',                     short: 'REGION',         name: 'europe-west3',  size: [400, 270]},
  'gcp-vpc':     {kind: 'group',   prov: 'gcp',                                        short: 'VPC',                                   size: [340, 220]},
  'gcp-subnet':  {kind: 'subzone', prov: 'gcp',                                        short: 'SUBNET',                                size: [260, 160]},
  'gcp-gke':     {kind: 'cluster', prov: 'gcp',                                        short: 'GKE',                                   size: [300, 180]}
};
fill(ROLES, 'label', 'catalog.role'); fill(ROLES, 'short', 'catalog.roleShort'); fill(ROLES, 'name', 'catalog.roleName');
/** Role of an area, if it has one that matches its kind. */
export const roleOf = a => (ROLES[a.role] && ROLES[a.role].kind === a.kind ? ROLES[a.role] : null);
/** What the area is called: “Resource Group”, otherwise its kind, e.g. “Subnet”. */
export const areaKindLabel = a => (roleOf(a) || {}).label || AREA_KIND[a.kind];
// Criticality. The German words are the values stored in the project file; critLabel() is what the user sees.
export const CRIT = ['hoch', 'mittel', 'niedrig'];
/** Display text of a criticality. A value the catalog does not know is shown as it is stored. */
export const critLabel = id => (CRIT.includes(id) ? tr(`catalog.crit.${id}`) : id);
export const SLO = lazyMap('catalog.slo', CRIT);

// Clearance status of a rule. l: label (catalog.status.<id>), c: color class
export const ST = localize({
  ok: {c: 'ok'}, pending: {c: 'pend'}, missing: {c: 'miss'},
  expired: {c: 'exp'}, undoc: {c: 'miss'}, intra: {c: 'exp'},
  nopath: {c: 'miss'}
}, 'l', 'catalog.status');
export const RULE_STATUS = ['ok', 'pending', 'missing', 'expired', 'undoc'];
export const RANK = {nopath: 4, missing: 3, undoc: 3, pending: 2, expired: 1, ok: 0, intra: 0};
export const pill = s => `<span class="pill ${ST[s].c}">${ST[s].l}</span>`;

// Firewall display: shape in the 3D view and position of the label on the canvas [dx, dy, anchor]
// The keys of FW_LBL (and 'frei' for a label placed by hand) are form values; fwLblLabel() is what the user sees. The MCP interface has its own English names, see LABEL_POS in mcp.js.
export const FW_SHAPE = lazyMap('catalog.fwShape', ['x', 'y', 'hub']);
export const FW_LBL = {unten: [0, 36, 'm'], oben: [0, -36, 'm'], rechts: [28, 0, 's'], links: [-28, 0, 'e']};
export const fwLblKey = f => Object.keys(FW_LBL).find(k => FW_LBL[k][0] === f.lbl[0] && FW_LBL[k][1] === f.lbl[1]) || 'frei';
/** Display text of a label position from fwLblKey(): one of the keys of FW_LBL or 'frei'. */
export const fwLblLabel = key => (FW_LBL[key] || key === 'frei' ? tr(`catalog.fwLbl.${key}`) : key);

// Colors and glyphs of the Deployment View (ArchiMate convention: Business yellow, Application blue, Technology green)
export const AMC = {biz: '#FFFFB5', app: '#B5FFFF', tech: '#C9E7B7'};
export const GLY = {
  node: '<path d="M.5 3.5h8.5v8H.5zM.5 3.5l2.5-3h8.5L9 3.5M11.5.5v8L9 11.5"/>',
  sysw: '<circle cx="5" cy="7" r="4.5"/><path d="M3.2 2.9a4.5 4.5 0 0 1 8.3 2.4 4.5 4.5 0 0 1-2.1 3.8"/>',
  tsvc: '<rect x=".5" y="2.5" width="11.5" height="7" rx="3.5"/>',
  appc: '<rect x="3" y=".5" width="9" height="11"/><rect x=".5" y="2.5" width="5.5" height="2.3" fill="#fff"/><rect x=".5" y="7" width="5.5" height="2.3" fill="#fff"/>',
  actor: '<circle cx="6" cy="2.5" r="2"/><path d="M6 4.5v4M2.5 6h7M6 8.5l-2.8 3.3M6 8.5l2.8 3.3"/>'
};
