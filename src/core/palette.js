// Palette: the stencils from which components, areas and firewalls are created on the canvas.
// A component is [type, name, technology]. The type determines icon, color and ArchiMate mapping (see TYPES in catalog.js).
// The name is the suggestion for the new component, the technology is the product name as the provider calls it.
// Areas and firewalls are objects with k: 'zone', 'subzone', 'group', 'cluster', 'ns' or 'fw'.
// Headings and generic names follow the language at the time they are read (dictionary namespace "palette"), so a new component
// gets its name in the language current at that moment. Product names are the same in every language and stay literals.
import { TYPES, ROLES, PROV, AREA_KIND } from './catalog.js';
import { tr } from './i18n.js';

// t('gen.db') stands in the tables below for a text from the dictionary, here palette.gen.db. The loop after SETS turns it into a getter.
const t = key => ({tr: `palette.${key}`});
const zone = prov => ({k: 'zone', prov, get label() { return tr('palette.zone', {name: PROV[prov].label.split(' / ')[0]}); }});
const area = k => ({k, get label() { return AREA_KIND[k]; }});
const role = id => ({k: ROLES[id].kind, role: id, prov: ROLES[id].prov, get label() { return ROLES[id].label; }});
// stem: the name suggested for the new firewall is “nsg-neu-01” in German and “nsg-new-01” in English
const fw = (label, kind = 'Firewall', stem = 'fw', vendor = '') => ({k: 'fw', label, kind, get name() { return tr('palette.fwName', {stem}); }, vendor});

export const SETS = {
  struct: {label: t('set.struct'), groups: [
    [t('group.zones'), [zone('onprem'), zone('dmz'), zone('intranet'), zone('inet'), zone('aws'), zone('azure'), zone('gcp'), zone('otc'), {k: 'zone', prov: 'other', label: t('zoneOther')}]],
    [t('group.areas'), [area('subzone'), area('group'), area('cluster'), area('ns')]],
    [t('group.crossings'), [fw('Firewall')]]
  ]},
  gen: {label: t('set.gen'), groups: [
    [t('group.app'), [['service', t('gen.service'), 'Deployment'], ['server', t('gen.server'), 'VM / Host'], ['vm', t('gen.vm'), ''], ['webapp', t('gen.webapp'), ''], ['function', t('gen.function'), 'Serverless'], ['workflow', 'Workflow', '']]],
    [t('group.net'), [['lb', t('gen.lb'), 'Layer 7'], ['proxy', t('gen.proxy'), ''], ['gateway', t('gen.gateway'), ''], ['dns', 'DNS', ''], ['cdn', 'CDN', ''], ['vpn', 'VPN', ''], ['router', 'Router', '']]],
    [t('group.data'), [['db', t('gen.db'), ''], ['cache', 'Cache', ''], ['bucket', t('gen.bucket'), ''], ['storage', t('gen.storage'), ''], ['backup', 'Backup', ''], ['queue', 'Queue', ''], ['stream', t('gen.stream'), ''], ['events', t('gen.events'), ''],
      ['dwh', t('gen.dwh'), ''], ['lake', t('gen.lake'), 'Lakehouse'], ['etl', t('gen.etl'), ''], ['analytics', 'Analytics', ''], ['search', t('gen.search'), ''], ['ai', t('gen.ai'), '']]],
    [t('group.secOps'), [['waf', 'WAF', ''], ['idp', t('gen.idp'), 'OAuth 2.0 / OIDC'], ['directory', t('gen.directory'), 'LDAP'], ['vault', 'Secrets', ''], ['monitor', 'Monitoring', ''], ['registry', 'Registry', ''], ['cicd', 'CI/CD', '']]],
    [t('group.outside'), [['actor', t('gen.actor'), ''], ['partner', t('gen.partner'), ''], ['saas', t('gen.saas'), ''], ['iot', t('gen.iot'), ''], ['mail', t('gen.mail'), '']]]
  ]},
  azure: {label: 'Azure', groups: [
    [t('group.struct'), [zone('azure'), role('az-sub'), role('az-region'), role('az-rg'), role('az-vnet'), role('az-subnet'), role('az-aks'), area('ns'), role('az-cae'),
      fw('Azure Firewall', 'Azure Firewall', 'afw', 'Azure'), fw('Network Security Group', 'Network Security Group', 'nsg', 'Azure')]],
    ['Compute', [['vm', 'Virtual Machine', 'Azure Virtual Machines'], ['vm', 'VM Scale Set', 'Azure Virtual Machine Scale Sets'], ['webapp', 'App Service', 'Azure App Service'], ['function', 'Function App', 'Azure Functions'],
      ['service', t('azure.aksWorkload'), 'AKS Deployment'], ['service', 'Container App', 'Azure Container Apps'], ['service', 'Container Instance', 'Azure Container Instances'], ['server', 'Batch', 'Azure Batch'], ['vm', 'Virtual Desktop', 'Azure Virtual Desktop']]],
    [t('group.net'), [['lb', 'Application Gateway', 'Azure Application Gateway'], ['lb', 'Load Balancer', 'Azure Load Balancer'], ['cdn', 'Front Door', 'Azure Front Door'], ['dns', 'Traffic Manager', 'Azure Traffic Manager'], ['dns', t('azure.dnsZone'), 'Azure DNS'],
      ['gateway', 'API Management', 'Azure API Management'], ['vpn', 'VPN Gateway', 'Azure VPN Gateway'], ['vpn', 'ExpressRoute', 'Azure ExpressRoute'], ['vpn', 'Private Endpoint', 'Azure Private Link'], ['router', 'NAT Gateway', 'Azure NAT Gateway'],
      ['router', 'Virtual WAN', 'Azure Virtual WAN'], ['proxy', 'Bastion', 'Azure Bastion'], ['waf', 'WAF', 'Azure Web Application Firewall'], ['waf', 'DDoS Protection', 'Azure DDoS Protection']]],
    [t('group.dataStorage'), [['db', 'SQL Database', 'Azure SQL Database'], ['db', 'SQL Managed Instance', 'Azure SQL Managed Instance'], ['db', 'Cosmos DB', 'Azure Cosmos DB'], ['db', 'PostgreSQL', 'Azure Database for PostgreSQL'], ['db', 'MySQL', 'Azure Database for MySQL'],
      ['cache', 'Redis Cache', 'Azure Cache for Redis'], ['bucket', 'Storage Account', 'Azure Storage'], ['bucket', 'Blob Storage', 'Azure Blob Storage'], ['lake', 'Data Lake Storage', 'Azure Data Lake Storage Gen2'], ['storage', 'Files', 'Azure Files'],
      ['storage', 'Managed Disk', 'Azure Managed Disks'], ['backup', 'Backup', 'Azure Backup']]],
    ['Integration', [['queue', 'Service Bus', 'Azure Service Bus'], ['stream', 'Event Hubs', 'Azure Event Hubs'], ['events', 'Event Grid', 'Azure Event Grid'], ['workflow', 'Logic App', 'Azure Logic Apps'], ['etl', 'Data Factory', 'Azure Data Factory'],
      ['mail', 'Notification Hubs', 'Azure Notification Hubs'], ['iot', 'IoT Hub', 'Azure IoT Hub']]],
    [t('group.analyticsAi'), [['lake', 'Databricks', 'Azure Databricks'], ['lake', 'Fabric', 'Microsoft Fabric'], ['dwh', 'Synapse Analytics', 'Azure Synapse Analytics'], ['stream', 'Stream Analytics', 'Azure Stream Analytics'], ['analytics', 'Data Explorer', 'Azure Data Explorer'],
      ['lake', 'HDInsight', 'Azure HDInsight'], ['analytics', 'Power BI', 'Microsoft Power BI'], ['directory', 'Purview', 'Microsoft Purview'], ['ai', 'Azure OpenAI', 'Azure OpenAI'], ['ai', 'AI Foundry', 'Azure AI Foundry'],
      ['ai', 'Machine Learning', 'Azure Machine Learning'], ['search', 'AI Search', 'Azure AI Search']]],
    [t('group.secId'), [['idp', 'Entra ID', 'Microsoft Entra ID'], ['directory', 'Entra Domain Services', 'Microsoft Entra Domain Services'], ['idp', 'Managed Identity', 'Azure Managed Identity'], ['vault', 'Key Vault', 'Azure Key Vault'],
      ['monitor', 'Defender for Cloud', 'Microsoft Defender for Cloud'], ['monitor', 'Sentinel', 'Microsoft Sentinel']]],
    [t('group.ops'), [['monitor', 'Azure Monitor', 'Azure Monitor'], ['monitor', 'Log Analytics', 'Azure Log Analytics'], ['monitor', 'Application Insights', 'Azure Application Insights'], ['registry', 'Container Registry', 'Azure Container Registry'],
      ['cicd', 'Azure DevOps', 'Azure DevOps'], ['workflow', 'Automation', 'Azure Automation']]]
  ]},
  aws: {label: 'AWS', groups: [
    [t('group.struct'), [zone('aws'), role('aws-account'), role('aws-region'), role('aws-az'), role('aws-vpc'), role('aws-subnet'), role('aws-eks'), area('ns'), role('aws-ecs'),
      fw('Security Group', 'Security Group', 'sg', 'AWS'), fw('Network ACL', 'Network ACL', 'nacl', 'AWS'), fw('Network Firewall', 'AWS Network Firewall', 'nfw', 'AWS')]],
    ['Compute', [['vm', 'EC2', 'Amazon EC2'], ['vm', 'Auto Scaling Group', 'Amazon EC2 Auto Scaling'], ['function', 'Lambda', 'AWS Lambda'], ['service', t('aws.eksWorkload'), 'Amazon EKS Deployment'], ['service', t('aws.ecsService'), 'Amazon ECS'],
      ['service', t('aws.fargateTask'), 'AWS Fargate'], ['webapp', 'App Runner', 'AWS App Runner'], ['webapp', 'Elastic Beanstalk', 'AWS Elastic Beanstalk'], ['server', 'Batch', 'AWS Batch']]],
    [t('group.net'), [['lb', 'ALB', 'Application Load Balancer'], ['lb', 'NLB', 'Network Load Balancer'], ['cdn', 'CloudFront', 'Amazon CloudFront'], ['cdn', 'Global Accelerator', 'AWS Global Accelerator'], ['dns', 'Route 53', 'Amazon Route 53'],
      ['gateway', 'API Gateway', 'Amazon API Gateway'], ['router', 'Transit Gateway', 'AWS Transit Gateway'], ['router', 'NAT Gateway', 'NAT Gateway'], ['router', 'Internet Gateway', 'Internet Gateway'], ['vpn', 'Site-to-Site VPN', 'AWS Site-to-Site VPN'],
      ['vpn', 'Direct Connect', 'AWS Direct Connect'], ['vpn', 'VPC Endpoint', 'AWS PrivateLink'], ['waf', 'WAF', 'AWS WAF'], ['waf', 'Shield', 'AWS Shield']]],
    [t('group.dataStorage'), [['db', 'RDS', 'Amazon RDS'], ['db', 'Aurora', 'Amazon Aurora'], ['db', 'DynamoDB', 'Amazon DynamoDB'], ['db', 'DocumentDB', 'Amazon DocumentDB'], ['cache', 'ElastiCache', 'Amazon ElastiCache'], ['bucket', 'S3', 'Amazon S3'],
      ['storage', 'EFS', 'Amazon EFS'], ['storage', 'EBS', 'Amazon EBS'], ['storage', 'FSx', 'Amazon FSx'], ['backup', 'Backup', 'AWS Backup']]],
    ['Integration', [['queue', 'SQS', 'Amazon SQS'], ['mail', 'SNS', 'Amazon SNS'], ['events', 'EventBridge', 'Amazon EventBridge'], ['stream', 'Kinesis Data Streams', 'Amazon Kinesis Data Streams'], ['stream', 'MSK', 'Amazon MSK'],
      ['stream', 'Data Firehose', 'Amazon Data Firehose'], ['queue', 'Amazon MQ', 'Amazon MQ'], ['workflow', 'Step Functions', 'AWS Step Functions'], ['mail', 'SES', 'Amazon SES'], ['iot', 'IoT Core', 'AWS IoT Core']]],
    [t('group.analyticsAi'), [['dwh', 'Redshift', 'Amazon Redshift'], ['etl', 'Glue', 'AWS Glue'], ['analytics', 'Athena', 'Amazon Athena'], ['lake', 'EMR', 'Amazon EMR'], ['lake', 'Lake Formation', 'AWS Lake Formation'], ['lake', 'Databricks', 'Databricks on AWS'],
      ['search', 'OpenSearch', 'Amazon OpenSearch Service'], ['analytics', 'QuickSight', 'Amazon QuickSight'], ['ai', 'SageMaker', 'Amazon SageMaker AI'], ['ai', 'Bedrock', 'Amazon Bedrock']]],
    [t('group.secId'), [['idp', 'IAM', 'AWS IAM'], ['idp', 'IAM Identity Center', 'AWS IAM Identity Center'], ['idp', 'Cognito', 'Amazon Cognito'], ['directory', 'Directory Service', 'AWS Directory Service'], ['vault', 'KMS', 'AWS KMS'],
      ['vault', 'Secrets Manager', 'AWS Secrets Manager'], ['vault', 'Certificate Manager', 'AWS Certificate Manager'], ['monitor', 'GuardDuty', 'Amazon GuardDuty'], ['monitor', 'Security Hub', 'AWS Security Hub']]],
    [t('group.ops'), [['monitor', 'CloudWatch', 'Amazon CloudWatch'], ['monitor', 'CloudTrail', 'AWS CloudTrail'], ['registry', 'ECR', 'Amazon ECR'], ['cicd', 'CodePipeline', 'AWS CodePipeline'], ['cicd', 'CloudFormation', 'AWS CloudFormation'],
      ['workflow', 'Systems Manager', 'AWS Systems Manager']]]
  ]},
  gcp: {label: 'Google Cloud', groups: [
    [t('group.struct'), [zone('gcp'), role('gcp-folder'), role('gcp-project'), role('gcp-region'), role('gcp-vpc'), role('gcp-subnet'), role('gcp-gke'), area('ns'),
      fw(t('gcp.vpcFwRules'), t('gcp.vpcFwRules'), 'fw-vpc', 'Google Cloud'), fw('Cloud NGFW', 'Cloud Next Generation Firewall', 'ngfw', 'Google Cloud')]],
    ['Compute', [['vm', 'Compute Engine', 'Compute Engine'], ['vm', 'Instance Group', 'Managed Instance Group'], ['service', 'Cloud Run', 'Cloud Run'], ['function', 'Cloud Run Function', 'Cloud Run Functions'], ['service', t('gcp.gkeWorkload'), 'GKE Deployment'],
      ['webapp', 'App Engine', 'App Engine'], ['server', 'Batch', 'Batch']]],
    [t('group.net'), [['lb', 'Load Balancer', 'Cloud Load Balancing'], ['cdn', 'Cloud CDN', 'Cloud CDN'], ['dns', 'Cloud DNS', 'Cloud DNS'], ['gateway', 'Apigee', 'Apigee'], ['gateway', 'API Gateway', 'API Gateway'], ['router', 'Cloud NAT', 'Cloud NAT'],
      ['router', 'Cloud Router', 'Cloud Router'], ['vpn', 'Cloud VPN', 'Cloud VPN'], ['vpn', 'Interconnect', 'Cloud Interconnect'], ['vpn', 'Private Service Connect', 'Private Service Connect'], ['waf', 'Cloud Armor', 'Google Cloud Armor'],
      ['proxy', 'Identity-Aware Proxy', 'Identity-Aware Proxy']]],
    [t('group.dataStorage'), [['db', 'Cloud SQL', 'Cloud SQL'], ['db', 'AlloyDB', 'AlloyDB for PostgreSQL'], ['db', 'Spanner', 'Spanner'], ['db', 'Firestore', 'Firestore'], ['db', 'Bigtable', 'Bigtable'], ['cache', 'Memorystore', 'Memorystore'],
      ['bucket', 'Cloud Storage', 'Cloud Storage'], ['storage', 'Filestore', 'Filestore'], ['storage', 'Persistent Disk', 'Persistent Disk'], ['backup', 'Backup and DR', 'Backup and DR Service']]],
    ['Integration', [['queue', 'Pub/Sub', 'Pub/Sub'], ['events', 'Eventarc', 'Eventarc'], ['workflow', 'Workflows', 'Workflows'], ['queue', 'Cloud Tasks', 'Cloud Tasks'], ['workflow', 'Cloud Scheduler', 'Cloud Scheduler']]],
    [t('group.analyticsAi'), [['dwh', 'BigQuery', 'BigQuery'], ['etl', 'Dataflow', 'Dataflow'], ['lake', 'Dataproc', 'Dataproc'], ['etl', 'Data Fusion', 'Cloud Data Fusion'], ['workflow', 'Composer', 'Cloud Composer'], ['lake', 'Dataplex', 'Dataplex'],
      ['lake', 'Databricks', 'Databricks on Google Cloud'], ['analytics', 'Looker', 'Looker'], ['ai', 'Vertex AI', 'Vertex AI'], ['search', 'Vertex AI Search', 'Vertex AI Search']]],
    [t('group.secId'), [['idp', 'Cloud IAM', 'Identity and Access Management'], ['idp', 'Identity Platform', 'Identity Platform'], ['directory', 'Cloud Identity', 'Cloud Identity'], ['vault', 'Cloud KMS', 'Cloud Key Management Service'],
      ['vault', 'Secret Manager', 'Secret Manager'], ['monitor', 'Security Command Center', 'Security Command Center']]],
    [t('group.ops'), [['monitor', 'Cloud Monitoring', 'Cloud Monitoring'], ['monitor', 'Cloud Logging', 'Cloud Logging'], ['registry', 'Artifact Registry', 'Artifact Registry'], ['cicd', 'Cloud Build', 'Cloud Build'], ['cicd', 'Cloud Deploy', 'Cloud Deploy']]]
  ]},
  k8s: {label: 'Kubernetes / OpenShift', groups: [
    [t('group.struct'), [area('cluster'), area('ns'), fw('NetworkPolicy', 'NetworkPolicy', 'netpol', 'Kubernetes')]],
    ['Workloads', [['service', 'Deployment', 'Kubernetes Deployment'], ['service', 'StatefulSet', 'Kubernetes StatefulSet'], ['service', 'DaemonSet', 'Kubernetes DaemonSet'], ['workflow', 'CronJob', 'Kubernetes CronJob'], ['service', 'Operator', 'OLM']]],
    [t('group.net'), [['lb', 'Service', 'ClusterIP'], ['gateway', 'Ingress / Route', 'OpenShift Route'], ['proxy', 'Service Mesh', 'Istio'], ['idp', t('k8s.oauthProxy'), 'Sidecar']]],
    [t('group.storageConfig'), [['storage', 'Persistent Volume', 'CSI'], ['vault', 'Secret', 'Kubernetes Secret']]],
    [t('group.ops'), [['monitor', 'Prometheus', t('k8s.monitoringStack')], ['cicd', 'Argo CD', 'GitOps'], ['registry', 'Registry', t('k8s.containerRegistry')]]]
  ]},
  prod: {label: t('set.prod'), groups: [
    [t('group.data'), [['lake', 'Databricks', 'Databricks'], ['dwh', 'Snowflake', 'Snowflake'], ['stream', 'Kafka', 'Apache Kafka'], ['stream', 'Confluent Cloud', 'Confluent Cloud'], ['lake', 'Spark', 'Apache Spark'], ['workflow', 'Airflow', 'Apache Airflow'],
      ['etl', 'dbt', 'dbt'], ['db', 'PostgreSQL', 'PostgreSQL'], ['db', 'Oracle DB', 'Oracle Database'], ['db', 'SQL Server', 'Microsoft SQL Server'], ['db', 'MongoDB', 'MongoDB'], ['cache', 'Redis', 'Redis'], ['search', 'Elasticsearch', 'Elasticsearch'],
      ['queue', 'RabbitMQ', 'RabbitMQ'], ['bucket', 'MinIO', 'MinIO'], ['analytics', 'Tableau', 'Tableau']]],
    [t('group.netId'), [['proxy', 'NGINX', 'NGINX'], ['lb', 'HAProxy', 'HAProxy'], ['proxy', 'Traefik', 'Traefik'], ['gateway', 'Kong', 'Kong Gateway'], ['cdn', 'Cloudflare', 'Cloudflare'], ['idp', 'Keycloak', 'Keycloak'], ['idp', 'Okta', 'Okta'],
      ['directory', 'Active Directory', 'Microsoft Active Directory'], ['vault', 'Vault', 'HashiCorp Vault']]],
    [t('group.ops'), [['cicd', 'GitHub', 'GitHub Actions'], ['cicd', 'GitLab', 'GitLab CI/CD'], ['cicd', 'Jenkins', 'Jenkins'], ['cicd', 'Terraform', 'Terraform'], ['registry', 'Harbor', 'Harbor'], ['monitor', 'Grafana', 'Grafana'], ['monitor', 'Splunk', 'Splunk'],
      ['monitor', 'Datadog', 'Datadog'], ['monitor', 'Elastic Stack', 'Elastic Stack']]],
    [t('group.apps'), [['server', 'SAP S/4HANA', 'SAP S/4HANA'], ['saas', 'Salesforce', 'Salesforce'], ['saas', 'ServiceNow', 'ServiceNow'], ['saas', 'Microsoft 365', 'Microsoft 365']]]
  ]},
  am: {label: 'ArchiMate', groups: [
    ['Technology', [['server', 'Node', 'ArchiMate · Technology'], ['db', 'System Software', 'ArchiMate · Technology'], ['lb', 'Technology Service', 'ArchiMate · Technology'], ['bucket', 'Artifact', 'ArchiMate · Technology'], ['gateway', 'Technology Interface', 'ArchiMate · Technology']]],
    [t('group.appBiz'), [['service', 'Application Component', 'ArchiMate · Application'], ['saas', 'Application Service', 'ArchiMate · Application'], ['actor', 'Business Actor', 'ArchiMate · Business']]]
  ]}
};
// Every t() in the tables becomes a getter, so that set names, headings and stencil names are looked up when they are read.
for (const set of Object.values(SETS)) for (const o of [set, ...set.groups, ...set.groups.flatMap(g => g[1])]) {
  for (const p of Object.keys(o)) { const v = Object.getOwnPropertyDescriptor(o, p).value; if (v && v.tr) Object.defineProperty(o, p, {get: () => tr(v.tr), enumerable: true}); }
}

const isNode = it => Array.isArray(it);
/** Label of a stencil in the palette. */
export const stencilLabel = it => (isNode(it) ? it[1] : it.label);
/** Icon and color variable of a stencil: [icon name, CSS variable]. */
export function stencilLook(it) {
  if (isNode(it)) return [TYPES[it[0]].icon, 'c-' + TYPES[it[0]].cat];
  if (it.k === 'fw') return ['firewall', 'fw-ic'];
  return [it.k, it.prov ? 'p-' + it.prov : 'ink-2'];
}

/** The groups of a stencil set with an id per stencil: [[group, [[id, stencil]]]]. The id is “set:number”. */
export function setGroups(key) {
  let i = 0;
  return SETS[key].groups.map(([label, items]) => [label, items.map(it => [`${key}:${i++}`, it])]);
}
/** Stencil for an id from setGroups(). */
export function stencil(ref) {
  const [key, i] = String(ref).split(':');
  return SETS[key] ? SETS[key].groups.flatMap(g => g[1])[+i] || null : null;
}
/** Searches name and technology across all stencil sets. Returns groups like setGroups(), one per set with hits. */
export function searchStencils(query) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hit = it => { const text = (isNode(it) ? `${it[1]} ${it[2]} ${TYPES[it[0]].label}` : `${it.label} ${it.kind || ''}`).toLowerCase(); return words.every(w => text.includes(w)); };
  return Object.keys(SETS).map(key => [SETS[key].label, setGroups(key).flatMap(g => g[1]).filter(([, it]) => hit(it))]).filter(g => g[1].length);
}
