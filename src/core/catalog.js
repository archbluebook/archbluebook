// Fester Katalog: Bausteintypen, Schablonensätze, Anbieter und Statuswerte.
// Was hier steht, ist Teil des Werkzeugs. Alles Projektspezifische liegt in der Projektdatei.
export const W = 156, H = 44;   // Kartengröße eines Bausteins im Canvas

// am: Zuordnung zu ArchiMate (Elementname, Schicht, Glyphe). h: Blockhöhe in der 3D-Ansicht.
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
  queue:     {label: 'Messaging / Stream',       icon: 'queue',     cat: 'data', am: ['System Software', 'tech', 'sysw'],         h: 20},
  server:    {label: 'Anwendungssystem',         icon: 'server',    cat: 'app',  am: ['Application Component', 'app', 'appc'],    h: 42},
  analytics: {label: 'Analytics',                icon: 'analytics', cat: 'data', am: ['Technology Service', 'tech', 'tsvc'],      h: 30},
  monitor:   {label: 'Monitoring / SIEM',        icon: 'monitor',   cat: 'sec',  am: ['Technology Service', 'tech', 'tsvc'],      h: 24},
  saas:      {label: 'SaaS-Dienst',              icon: 'saas',      cat: 'ext',  am: ['Technology Service', 'tech', 'tsvc'],      h: 20}
};

export const SETS = {
  gen:   {label: 'Generisch', items: [['service', 'Container-Service', 'Deployment'], ['server', 'Anwendung', 'VM / Host'], ['lb', 'Load Balancer', 'Layer 7'], ['proxy', 'Reverse Proxy', ''], ['gateway', 'API-Gateway', ''], ['waf', 'WAF', ''], ['idp', 'Identity Provider', 'OAuth 2.0 / OIDC'], ['directory', 'Verzeichnis', 'LDAP'], ['db', 'Datenbank', ''], ['bucket', 'Object Storage', ''], ['queue', 'Queue / Stream', ''], ['analytics', 'Analytics', ''], ['monitor', 'Monitoring', ''], ['saas', 'SaaS-Dienst', ''], ['actor', 'Akteur', ''], ['partner', 'Externes System', '']]},
  am:    {label: 'ArchiMate', items: [['server', 'Node', 'ArchiMate · Technology'], ['db', 'System Software', 'ArchiMate · Technology'], ['lb', 'Technology Service', 'ArchiMate · Technology'], ['bucket', 'Artifact', 'ArchiMate · Technology'], ['gateway', 'Technology Interface', 'ArchiMate · Technology'], ['service', 'Application Component', 'ArchiMate · Application'], ['actor', 'Business Actor', 'ArchiMate · Business'], ['saas', 'Application Service', 'ArchiMate · Application']]},
  k8s:   {label: 'K8s / OpenShift', items: [['service', 'Deployment', 'Kubernetes'], ['service', 'StatefulSet', 'Kubernetes'], ['lb', 'Service', 'ClusterIP'], ['gateway', 'Ingress / Route', 'OpenShift Route'], ['queue', 'Operator', 'OLM'], ['bucket', 'Persistent Volume', 'CSI'], ['idp', 'OAuth-Proxy', 'Sidecar'], ['monitor', 'Prometheus', 'Monitoring-Stack']]},
  aws:   {label: 'AWS', items: [['server', 'EC2', 'AWS EC2'], ['service', 'EKS-Workload', 'AWS EKS'], ['lb', 'ALB', 'AWS ALB'], ['gateway', 'API Gateway', 'AWS'], ['db', 'RDS', 'AWS RDS'], ['bucket', 'S3', 'AWS S3'], ['queue', 'SQS', 'AWS SQS'], ['idp', 'Cognito', 'AWS Cognito']]},
  azure: {label: 'Azure', items: [['server', 'Virtual Machine', 'Azure VM'], ['service', 'AKS-Workload', 'Azure AKS'], ['lb', 'App Gateway', 'Azure'], ['gateway', 'API Management', 'Azure APIM'], ['db', 'SQL Database', 'Azure SQL'], ['bucket', 'Blob Storage', 'Azure Storage'], ['queue', 'Service Bus', 'Azure'], ['idp', 'Entra ID', 'OIDC']]},
  gcp:   {label: 'GCP', items: [['server', 'Compute Engine', 'GCP GCE'], ['service', 'GKE-Workload', 'GCP GKE'], ['lb', 'Cloud Load Balancing', 'GCP'], ['gateway', 'Apigee', 'GCP'], ['db', 'Cloud SQL', 'GCP'], ['bucket', 'Cloud Storage', 'GCP GCS'], ['queue', 'Pub/Sub', 'GCP'], ['analytics', 'BigQuery', 'GCP']]}
};

// Schablonen für Struktur: Zonen, Teilnetze, Cluster und Firewalls
export const STRUCT = [
  {k: 'zone', prov: 'onprem', label: 'Zone On-Prem', icon: 'zone'},
  {k: 'zone', prov: 'dmz', label: 'Zone DMZ', icon: 'zone'},
  {k: 'zone', prov: 'inet', label: 'Zone Internet', icon: 'zone'},
  {k: 'zone', prov: 'aws', label: 'Zone AWS', icon: 'zone'},
  {k: 'zone', prov: 'azure', label: 'Zone Azure', icon: 'zone'},
  {k: 'zone', prov: 'gcp', label: 'Zone GCP', icon: 'zone'},
  {k: 'zone', prov: 'otc', label: 'Zone OTC', icon: 'zone'},
  {k: 'zone', prov: 'other', label: 'Zone sonstige', icon: 'zone'},
  {k: 'subzone', label: 'Teilnetz', icon: 'subzone'},
  {k: 'cluster', label: 'Cluster', icon: 'cluster'},
  {k: 'ns', label: 'Namespace', icon: 'ns'},
  {k: 'fw', label: 'Firewall', icon: 'firewall'}
];

// short: Kürzel im Zonenkopf, pt: Schriftfarbe auf der Anbieterfarbe
export const PROV = {
  aws: {label: 'AWS', short: 'AWS', pt: '#1A1200'},
  azure: {label: 'Azure', short: 'AZURE', pt: '#FFFFFF'},
  gcp: {label: 'Google Cloud', short: 'GCP', pt: '#FFFFFF'},
  otc: {label: 'Open Telekom Cloud', short: 'OTC', pt: '#FFFFFF'},
  onprem: {label: 'On-Premises / Rechenzentrum', short: 'DC', pt: '#FFFFFF'},
  dmz: {label: 'DMZ', short: 'DC', pt: '#FFFFFF'},
  inet: {label: 'Internet / extern', short: 'EXT', pt: '#10151C'},
  other: {label: 'Sonstiges Netz', short: 'NET', pt: '#FFFFFF'}
};

export const AREA_KIND = {zone: 'Netzwerkzone', subzone: 'Teilnetz', cluster: 'Cluster', ns: 'Namespace'};
export const CRIT = ['hoch', 'mittel', 'niedrig'];
export const SLO = {hoch: '99,9 %, Bereitschaft rund um die Uhr', mittel: '99,5 %, Betrieb zu Geschäftszeiten', niedrig: '99,0 %, bestmöglicher Betrieb'};

// Freigabestatus einer Regel. c: Farbklasse
export const ST = {
  ok: {l: 'Umgesetzt', c: 'ok'}, pending: {l: 'Beantragt', c: 'pend'}, missing: {l: 'Ticket fehlt', c: 'miss'},
  expired: {l: 'Abgelaufen', c: 'exp'}, undoc: {l: 'Nicht dokumentiert', c: 'miss'}, intra: {l: 'Zonenintern', c: 'exp'},
  nopath: {l: 'Kein Übergang', c: 'miss'}
};
export const RULE_STATUS = ['ok', 'pending', 'missing', 'expired', 'undoc'];
export const RANK = {nopath: 4, missing: 3, undoc: 3, pending: 2, expired: 1, ok: 0, intra: 0};
export const pill = s => `<span class="pill ${ST[s].c}">${ST[s].l}</span>`;

// Firewall-Darstellung: Form in der 3D-Ansicht und Lage der Beschriftung im Canvas [dx, dy, Anker]
export const FW_SHAPE = {x: 'Wand quer zur Waagerechten', y: 'Wand quer zur Senkrechten', hub: 'Knoten (Hub)'};
export const FW_LBL = {unten: [0, 36, 'm'], oben: [0, -36, 'm'], rechts: [28, 0, 's'], links: [-28, 0, 'e']};
export const fwLblKey = f => Object.keys(FW_LBL).find(k => FW_LBL[k][0] === f.lbl[0] && FW_LBL[k][1] === f.lbl[1]) || 'frei';

// Farben und Glyphen der Deployment-Sicht (ArchiMate-Konvention: Business gelb, Application blau, Technology grün)
export const AMC = {biz: '#FFFFB5', app: '#B5FFFF', tech: '#C9E7B7'};
export const GLY = {
  node: '<path d="M.5 3.5h8.5v8H.5zM.5 3.5l2.5-3h8.5L9 3.5M11.5.5v8L9 11.5"/>',
  sysw: '<circle cx="5" cy="7" r="4.5"/><path d="M3.2 2.9a4.5 4.5 0 0 1 8.3 2.4 4.5 4.5 0 0 1-2.1 3.8"/>',
  tsvc: '<rect x=".5" y="2.5" width="11.5" height="7" rx="3.5"/>',
  appc: '<rect x="3" y=".5" width="9" height="11"/><rect x=".5" y="2.5" width="5.5" height="2.3" fill="#fff"/><rect x=".5" y="7" width="5.5" height="2.3" fill="#fff"/>',
  actor: '<circle cx="6" cy="2.5" r="2"/><path d="M6 4.5v4M2.5 6h7M6 8.5l-2.8 3.3M6 8.5l2.8 3.3"/>'
};
