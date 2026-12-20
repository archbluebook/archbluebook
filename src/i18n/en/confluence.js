// Texts of the namespace "confluence" (en).
export default {
  // Page titles: the upload script finds its pages by them, so a title that differs between the languages is a different page
  'confluence.title.root': 'Architecture',
  'confluence.title.deployment': 'Deployment view',
  'confluence.title.zones': 'Network zones',
  'confluence.title.nodes': 'Components',
  'confluence.title.conns': 'Connections',
  'confluence.title.ifcs': 'Interfaces',
  'confluence.title.fws': 'Firewall clearances',
  'confluence.title.tickets': 'Tickets',

  // Second part of the labels on component, interface and firewall pages
  'confluence.label.component': 'component',
  'confluence.label.ifc': 'interface',
  'confluence.label.fw': 'firewall',

  // Headings
  'confluence.h.overview': 'Overview',
  'confluence.h.figures': 'Key figures',
  'confluence.h.pages': 'Pages',
  'confluence.h.elements': 'Elements',
  'confluence.h.relations': 'Relationships',
  'confluence.h.crossings': 'Crossings',
  'confluence.h.matrix': 'Zone matrix',
  'confluence.h.purpose': 'Purpose and responsibility',
  'confluence.h.conns': 'Connections',
  'confluence.h.group': 'Object group',
  'confluence.h.adr': 'Architecture decisions',
  'confluence.h.links': 'Further documentation',
  'confluence.h.scenarios': 'Scenarios',
  'confluence.h.rules': 'Rules',
  'confluence.h.groups': 'Object groups',

  // Column headers and property names
  'confluence.col.project': 'Project',
  'confluence.col.env': 'Environment',
  'confluence.col.modelVersion': 'Model version',
  'confluence.col.zones': 'Network zones',
  'confluence.col.components': 'Components',
  'confluence.col.conns': 'Connections',
  'confluence.col.ifcs': 'Interfaces',
  'confluence.col.fws': 'Firewalls',
  'confluence.col.fwRules': 'Firewall rules',
  'confluence.col.amElement': 'ArchiMate element',
  'confluence.col.layer': 'Layer',
  'confluence.col.count': 'Count',
  'confluence.col.zone': 'Zone',
  'confluence.col.kind': 'Kind',
  'confluence.col.prov': 'Provider',
  'confluence.col.net': 'Network, location',
  'confluence.col.between': 'Between',
  'confluence.col.and': 'and',
  'confluence.col.fwsOnRoute': 'Firewalls on the route',
  'confluence.col.component': 'Component',
  'confluence.col.type': 'Type',
  'confluence.col.tech': 'Technology',
  'confluence.col.owner': 'Owner',
  'confluence.col.crit': 'Criticality',
  'confluence.col.host': 'Runtime environment',
  'confluence.col.sla': 'Availability',
  'confluence.col.dir': 'Direction',
  'confluence.col.peer': 'Peer',
  'confluence.col.proto': 'Protocol',
  'confluence.col.clearance': 'Clearance',
  'confluence.col.purpose': 'Purpose',
  'confluence.col.group': 'Group',
  'confluence.col.addr': 'Addresses',
  'confluence.col.from': 'From',
  'confluence.col.to': 'To',
  'confluence.col.ticket': 'Ticket',
  'confluence.col.other': 'Neighboring system',
  'confluence.col.ifc': 'Interface',
  'confluence.col.support': 'Support',
  'confluence.col.contract': 'Contract',
  'confluence.col.user': 'User',
  'confluence.col.perm': 'Permission',
  'confluence.col.ours': 'Own component',
  'confluence.col.since': 'Valid since',
  'confluence.col.fw': 'Firewall',
  'confluence.col.vendor': 'Vendor',
  'confluence.col.mgmt': 'Management',
  'confluence.col.rules': 'Rules',
  'confluence.col.nr': 'No.',
  'confluence.col.rule': 'Rule',
  'confluence.col.src': 'Source',
  'confluence.col.dst': 'Destination',
  'confluence.col.svc': 'Service',
  'confluence.col.status': 'Status',
  'confluence.col.valid': 'Valid',
  'confluence.col.title': 'Title',
  'confluence.col.state': 'State',
  'confluence.col.date': 'Date',
  'confluence.col.by': 'Requested by',

  // Shared values
  'confluence.dir.in': 'inbound',
  'confluence.dir.out': 'outbound',
  'confluence.open': 'still open',
  'confluence.noZone': 'no zone',
  'confluence.noZoneHeading': 'No zone',
  'confluence.noAddr': 'no addresses yet',
  'confluence.noDesc': 'Not described yet.',
  'confluence.date': '{y}-{m}-{d}',
  'confluence.foot': 'Generated with {app}. Changes belong in the model: the next export overwrites this page.',

  // Root page
  'confluence.root.info': '{app} generates these pages from the architecture model, as of {date}. Changes belong in the model: the next export overwrites the pages.',
  'confluence.root.infoVersion': '{app} generates these pages from the architecture model (model v{v}), as of {date}. Changes belong in the model: the next export overwrites the pages.',
  'confluence.root.attached': 'The model is attached to this page as {file}.',
  'confluence.root.crossing': '{link}, {n} of them through a firewall',
  'confluence.root.neighbors.one': '{link} to {n} neighboring system',
  'confluence.root.neighbors.other': '{link} to {n} neighboring systems',

  // Deployment view
  'confluence.deploy.note': 'The view is derived from the model and is not maintained separately. The notation follows ArchiMate 3.2.',
  'confluence.deploy.svg': 'Sheet as SVG',
  'confluence.deploy.grouping': 'Grouping (zone, group)',
  'confluence.deploy.composition': '{n} (clusters, namespaces)',

  // Network zones
  'confluence.zones.none': 'No zones yet.',
  'confluence.zones.noCrossings': 'No crossings between zones yet.',
  'confluence.zones.matrixNote': 'Number of connections from row to column. The color shows the worst clearance status in the cell.',
  'confluence.zones.fromTo': 'from \\ to',

  // Components and connections
  'confluence.nodes.none': 'No components yet.',
  'confluence.node.noConns': 'No connections documented.',
  'confluence.conns.none': 'No connections yet.',
  'confluence.conns.noneAssigned': 'No connections assigned yet.',

  // Interfaces
  'confluence.ifcs.note': 'Interfaces are the connections between the system and its neighboring systems. The contract is on the page of the interface.',
  'confluence.ifc.noContract': 'There is no contract for this interface yet.',

  // Firewall clearances
  'confluence.fws.none': 'No firewalls yet.',
  'confluence.fws.note': 'The rules are derived from the connections of the model: one rule per connection on every firewall on its route.',
  'confluence.fws.csv': 'Rule set as CSV',
  'confluence.fw.extra': '(extra rule without a connection in the model)',
  'confluence.fw.noRules': 'No rules.',

  // File and folder names in the package
  'confluence.file.project': 'project',
  'confluence.file.overview': 'overview',
  'confluence.file.context': 'context',
  'confluence.file.rules': 'firewall-rules',
  'confluence.file.pages': 'pages',
  'confluence.file.attachments': 'attachments',
  'confluence.file.page': 'page',
  'confluence.file.readme': 'README.txt',

  // Instructions file in the package. Folder names as in confluence.file.pages and confluence.file.attachments.
  'confluence.readme': `{title}
Confluence package, generated with {generator} on {date}.

CONTENTS

  manifest.json           the page tree: titles, order, attachments
  pages/                  one file per page in the Confluence storage format
  attachments/            diagrams, project file and rule set
  confluence-upload.mjs   uploads everything to Confluence

PAGE TREE

{tree}

UPLOADING

You need Node.js version 18 or later (https://nodejs.org) and an access token with write permission in the space.
Unpack the archive and run in this folder:

  Confluence Data Center or Server, with a personal access token:

    node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architecture"

  Confluence Cloud, with email address and API token:

    node confluence-upload.mjs --url https://example.atlassian.net --space ARCH --parent "Architecture" --user name@example.com

The script asks for the token. To skip the prompt, set the environment variable CONFLUENCE_TOKEN.

  --space     key of the space
  --parent    title of the page the tree is placed under. Without it, the tree sits at the top level of the space.
  --dry-run   shows what would happen and changes nothing
  --adopt     also overwrites pages of the same name that do not come from {app}

UPLOADING AGAIN

Upload a new package with the same options. The script finds the pages by their title, overwrites only
what has changed and creates new pages. It does not delete pages whose component, firewall or interface
no longer exists in the model. It lists them at the end so that someone can check them in Confluence.

Every generated page carries the label "{label}". That is how the script knows which pages it may overwrite.
Changes that someone makes to these pages in Confluence are lost with the next upload.

IF IT DOES NOT WORK

  401  Token or user is wrong. In the cloud, --user is required.
  403  The account may not create or change pages in the space.
  404  Address or space key is wrong. If Confluence is served under a path, the path is part of the address,
       for example https://intranet.example.com/confluence.
  Certificate errors: with your own certificate authority, pass its certificate with NODE_EXTRA_CA_CERTS.
`
};
