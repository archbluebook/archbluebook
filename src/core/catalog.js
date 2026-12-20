// Fixed catalog: component types, providers, area kinds and status values. The stencils of the palette are in palette.js.
// What is listed here is part of the tool. Everything project-specific lives in the project file.
export const W = 156, H = 44;   // card size of a component on the canvas

// am: mapping to ArchiMate (element name, layer, glyph). h: block height in the 3D view.
export const TYPES = {
  actor:     {label: 'Akteur',                   icon: 'actor',     cat: 'ext',  am: ['Business Actor', 'biz', 'actor'],          h: 14},
  partner:   {label: 'Externes System',          icon: 'partner',   cat: 'ext',  am: ['Business Actor', 'biz', 'actor'],          h: 22},
  waf:       {label: 'Web Application Firewall', icon: 'waf',       cat: 'sec',  am: ['Node', 'tech', 'node'],                    h: 32},
  proxy:     {label: 'Reverse Proxy',            icon: 'proxy',     cat: 'net',  am: ['System Software', 'tech', 'sysw'],         h: 24},
  gateway:   {label: 'API-Gateway',              icon: 'gateway',   cat: 'net',  am: ['System Software', 'tech', 'sysw'],         h: 30},
  lb:        {label: 'Load Balancer',            icon: 'lb',        cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 18},
  service:   {label: 'Container-Service',        icon: 'service',   cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 26},
  db:        {label: 'Datenbank',                icon: 'db',        cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 36},
  bucket:    {label: 'Object Storage',           icon: 'bucket',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  idp:       {label: 'Identity Provider',        icon: 'idp',       cat: 'sec',  am: ['Application Component', 'app', 'appc'],    h: 32},
  directory: {label: 'Verzeichnisdienst',        icon: 'directory', cat: 'sec',  am: ['System Software', 'tech', 'sysw'],         h: 30},
  queue:     {label: 'Messaging / Queue',        icon: 'queue',     cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 20},
  server:    {label: 'Anwendungssystem',         icon: 'server',    cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 42},
  analytics: {label: 'Analytics',                icon: 'analytics', cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 30},
  monitor:   {label: 'Monitoring / SIEM',        icon: 'monitor',   cat: 'sec',  am: ['Technology Service', 'tech', 'tsvc'],      h: 24},
  saas:      {label: 'SaaS-Dienst',              icon: 'saas',      cat: 'ext',  am: ['Technology Service', 'tech', 'tsvc'],      h: 20},
  vm:        {label: 'Virtuelle Maschine',       icon: 'vm',        cat: 'app',  am: ['Node', 'tech', 'node'],                    h: 38},
  webapp:    {label: 'Web-App',                  icon: 'webapp',    cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 26},
  function:  {label: 'Serverless-Funktion',      icon: 'function',  cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 18},
  workflow:  {label: 'Workflow / Orchestrierung', icon: 'workflow', cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 22},
  ai:        {label: 'KI / Machine Learning',    icon: 'ai',        cat: 'app',  am: ['Technology Service', 'tech', 'tsvc'],      h: 28},
  registry:  {label: 'Registry / Artefakte',     icon: 'registry',  cat: 'app',  am: ['System Software', 'tech', 'sysw'],         h: 24},
  cicd:      {label: 'CI/CD',                    icon: 'cicd',      cat: 'app',  am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  dns:       {label: 'DNS',                      icon: 'dns',       cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 16},
  cdn:       {label: 'CDN / Edge',               icon: 'cdn',       cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 18},
  vpn:       {label: 'VPN / private Verbindung', icon: 'vpn',       cat: 'net',  am: ['Technology Service', 'tech', 'tsvc'],      h: 16},
  router:    {label: 'Router / NAT / Transit',   icon: 'router',    cat: 'net',  am: ['Node', 'tech', 'node'],                    h: 22},
  cache:     {label: 'Cache',                    icon: 'cache',     cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 24},
  storage:   {label: 'Datei- / Blockspeicher',   icon: 'storage',   cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  backup:    {label: 'Backup',                   icon: 'backup',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 22},
  stream:    {label: 'Event-Streaming',          icon: 'stream',    cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 22},
  events:    {label: 'Event-Bus',                icon: 'events',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 18},
  dwh:       {label: 'Data Warehouse',           icon: 'dwh',       cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 38},
  lake:      {label: 'Datenplattform / Lakehouse', icon: 'lake',    cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 40},
  etl:       {label: 'Datenpipeline / Integration', icon: 'etl',    cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 24},
  search:    {label: 'Suche',                    icon: 'search',    cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 26},
  vault:     {label: 'Secrets / Schlüssel',      icon: 'vault',     cat: 'sec',  am: ['Technology Service', 'tech', 'tsvc'],      h: 26},
  iot:       {label: 'IoT / Gerät',              icon: 'iot',       cat: 'ext',  am: ['Node', 'tech', 'node'],                    h: 16},
  mail:      {label: 'Benachrichtigung / E-Mail', icon: 'mail',     cat: 'ext',  am: ['Technology Service', 'tech', 'tsvc'],      h: 16}
};

// short: abbreviation in the zone header, pt: text color on the provider color
export const PROV = {
  aws: {label: 'AWS', short: 'AWS', pt: '#1A1200'},
  azure: {label: 'Azure', short: 'AZURE', pt: '#FFFFFF'},
  gcp: {label: 'Google Cloud', short: 'GCP', pt: '#FFFFFF'},
  otc: {label: 'Open Telekom Cloud', short: 'OTC', pt: '#FFFFFF'},
  onprem: {label: 'On-Premises / Rechenzentrum', short: 'DC', pt: '#FFFFFF'},
  dmz: {label: 'DMZ', short: 'DC', pt: '#FFFFFF'},
  intranet: {label: 'Intranet', short: 'INT', pt: '#FFFFFF'},
  inet: {label: 'Internet / extern', short: 'EXT', pt: '#10151C'},
  other: {label: 'Sonstiges Netz', short: 'NET', pt: '#FFFFFF'}
};

// Kinds of areas. Zone and subnet are network segments; group, cluster and namespace only organize.
export const AREA_KIND = {zone: 'Netzwerkzone', subzone: 'Teilnetz', group: 'Gruppe', cluster: 'Cluster', ns: 'Namespace'};

// Roles: what an area is called at a provider. kind defines how it behaves.
// short is the badge in the area header, name the suggestion for a new one, size its size on creation.
// Only the subnets are network segments: that is where security groups and network ACLs sit. VNet and VPC organize, like subscription or account.
// To treat a whole VNet as a network boundary, draw it as a zone.
export const ROLES = {
  'az-sub':      {kind: 'group',   prov: 'azure', label: 'Subscription',               short: 'SUBSCRIPTION',   name: 'sub-neu',       size: [440, 300]},
  'az-region':   {kind: 'group',   prov: 'azure', label: 'Region',                     short: 'REGION',         name: 'West Europe',   size: [400, 270]},
  'az-rg':       {kind: 'group',   prov: 'azure', label: 'Resource Group',             short: 'RESOURCE GROUP', name: 'rg-neu',        size: [380, 250]},
  'az-vnet':     {kind: 'group',   prov: 'azure', label: 'Virtual Network',            short: 'VNET',           name: 'vnet-neu',      size: [340, 220]},
  'az-subnet':   {kind: 'subzone', prov: 'azure', label: 'Subnetz',                    short: 'SUBNET',         name: 'snet-neu',      size: [260, 160]},
  'az-aks':      {kind: 'cluster', prov: 'azure', label: 'AKS-Cluster',                short: 'AKS',            name: 'aks-neu',       size: [300, 180]},
  'az-cae':      {kind: 'cluster', prov: 'azure', label: 'Container Apps Environment', short: 'CONTAINER APPS', name: 'cae-neu',       size: [300, 180]},
  'aws-account': {kind: 'group',   prov: 'aws',   label: 'Account',                    short: 'ACCOUNT',        name: 'account-neu',   size: [440, 300]},
  'aws-region':  {kind: 'group',   prov: 'aws',   label: 'Region',                     short: 'REGION',         name: 'eu-central-1',  size: [400, 270]},
  'aws-az':      {kind: 'group',   prov: 'aws',   label: 'Availability Zone',          short: 'AZ',             name: 'eu-central-1a', size: [340, 230]},
  'aws-vpc':     {kind: 'group',   prov: 'aws',   label: 'VPC',                        short: 'VPC',            name: 'vpc-neu',       size: [340, 220]},
  'aws-subnet':  {kind: 'subzone', prov: 'aws',   label: 'Subnet',                     short: 'SUBNET',         name: 'subnet-neu',    size: [260, 160]},
  'aws-eks':     {kind: 'cluster', prov: 'aws',   label: 'EKS-Cluster',                short: 'EKS',            name: 'eks-neu',       size: [300, 180]},
  'aws-ecs':     {kind: 'cluster', prov: 'aws',   label: 'ECS-Cluster',                short: 'ECS',            name: 'ecs-neu',       size: [300, 180]},
  'gcp-folder':  {kind: 'group',   prov: 'gcp',   label: 'Ordner',                     short: 'ORDNER',         name: 'ordner-neu',    size: [460, 320]},
  'gcp-project': {kind: 'group',   prov: 'gcp',   label: 'Projekt',                    short: 'PROJEKT',        name: 'projekt-neu',   size: [440, 300]},
  'gcp-region':  {kind: 'group',   prov: 'gcp',   label: 'Region',                     short: 'REGION',         name: 'europe-west3',  size: [400, 270]},
  'gcp-vpc':     {kind: 'group',   prov: 'gcp',   label: 'VPC-Netzwerk',               short: 'VPC',            name: 'vpc-neu',       size: [340, 220]},
  'gcp-subnet':  {kind: 'subzone', prov: 'gcp',   label: 'Subnetz',                    short: 'SUBNET',         name: 'subnet-neu',    size: [260, 160]},
  'gcp-gke':     {kind: 'cluster', prov: 'gcp',   label: 'GKE-Cluster',                short: 'GKE',            name: 'gke-neu',       size: [300, 180]}
};
/** Role of an area, if it has one that matches its kind. */
export const roleOf = a => (ROLES[a.role] && ROLES[a.role].kind === a.kind ? ROLES[a.role] : null);
/** What the area is called: “Resource Group”, otherwise its kind, e.g. “Teilnetz”. */
export const areaKindLabel = a => (roleOf(a) || {}).label || AREA_KIND[a.kind];
export const CRIT = ['hoch', 'mittel', 'niedrig'];
export const SLO = {hoch: '99,9 %, Bereitschaft rund um die Uhr', mittel: '99,5 %, Betrieb zu Geschäftszeiten', niedrig: '99,0 %, bestmöglicher Betrieb'};

// Clearance status of a rule. c: color class
export const ST = {
  ok: {l: 'Umgesetzt', c: 'ok'}, pending: {l: 'Beantragt', c: 'pend'}, missing: {l: 'Ticket fehlt', c: 'miss'},
  expired: {l: 'Abgelaufen', c: 'exp'}, undoc: {l: 'Nicht dokumentiert', c: 'miss'}, intra: {l: 'Zonenintern', c: 'exp'},
  nopath: {l: 'Kein Übergang', c: 'miss'}
};
export const RULE_STATUS = ['ok', 'pending', 'missing', 'expired', 'undoc'];
export const RANK = {nopath: 4, missing: 3, undoc: 3, pending: 2, expired: 1, ok: 0, intra: 0};
export const pill = s => `<span class="pill ${ST[s].c}">${ST[s].l}</span>`;

// Firewall display: shape in the 3D view and position of the label on the canvas [dx, dy, anchor]
export const FW_SHAPE = {x: 'Wand quer zur Waagerechten', y: 'Wand quer zur Senkrechten', hub: 'Knoten (Hub)'};
export const FW_LBL = {unten: [0, 36, 'm'], oben: [0, -36, 'm'], rechts: [28, 0, 's'], links: [-28, 0, 'e']};
export const fwLblKey = f => Object.keys(FW_LBL).find(k => FW_LBL[k][0] === f.lbl[0] && FW_LBL[k][1] === f.lbl[1]) || 'frei';

// Colors and glyphs of the Deployment View (ArchiMate convention: Business yellow, Application blue, Technology green)
export const AMC = {biz: '#FFFFB5', app: '#B5FFFF', tech: '#C9E7B7'};
export const GLY = {
  node: '<path d="M.5 3.5h8.5v8H.5zM.5 3.5l2.5-3h8.5L9 3.5M11.5.5v8L9 11.5"/>',
  sysw: '<circle cx="5" cy="7" r="4.5"/><path d="M3.2 2.9a4.5 4.5 0 0 1 8.3 2.4 4.5 4.5 0 0 1-2.1 3.8"/>',
  tsvc: '<rect x=".5" y="2.5" width="11.5" height="7" rx="3.5"/>',
  appc: '<rect x="3" y=".5" width="9" height="11"/><rect x=".5" y="2.5" width="5.5" height="2.3" fill="#fff"/><rect x=".5" y="7" width="5.5" height="2.3" fill="#fff"/>',
  actor: '<circle cx="6" cy="2.5" r="2"/><path d="M6 4.5v4M2.5 6h7M6 8.5l-2.8 3.3M6 8.5l2.8 3.3"/>'
};
