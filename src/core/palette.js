// Palette: die Schablonen, aus denen im Canvas Bausteine, Flächen und Firewalls entstehen.
// Ein Baustein ist [Typ, Name, Technologie]. Der Typ bestimmt Symbol, Farbe und ArchiMate-Zuordnung (siehe TYPES in catalog.js).
// Der Name ist der Vorschlag für die neue Komponente, die Technologie der Produktname, wie er beim Anbieter heißt.
// Flächen und Firewalls sind Objekte mit k: 'zone', 'subzone', 'group', 'cluster', 'ns' oder 'fw'.
import { TYPES, ROLES, PROV } from './catalog.js';

const zone = prov => ({k: 'zone', prov, label: 'Zone ' + PROV[prov].label.split(' / ')[0]});
const area = (k, label) => ({k, label});
const role = id => ({k: ROLES[id].kind, role: id, prov: ROLES[id].prov, label: ROLES[id].label});
const fw = (label, kind = 'Firewall', name = 'fw-neu-01', vendor = '') => ({k: 'fw', label, kind, name, vendor});

export const SETS = {
  struct: {label: 'Struktur', groups: [
    ['Zonen', [zone('onprem'), zone('dmz'), zone('intranet'), zone('inet'), zone('aws'), zone('azure'), zone('gcp'), zone('otc'), {k: 'zone', prov: 'other', label: 'Zone sonstige'}]],
    ['Flächen', [area('subzone', 'Teilnetz'), area('group', 'Gruppe'), area('cluster', 'Cluster'), area('ns', 'Namespace')]],
    ['Übergänge', [fw('Firewall')]]
  ]},
  gen: {label: 'Generisch', groups: [
    ['Anwendung', [['service', 'Container-Service', 'Deployment'], ['server', 'Anwendung', 'VM / Host'], ['vm', 'Virtuelle Maschine', ''], ['webapp', 'Web-App', ''], ['function', 'Funktion', 'Serverless'], ['workflow', 'Workflow', '']]],
    ['Netzwerk', [['lb', 'Load Balancer', 'Layer 7'], ['proxy', 'Reverse Proxy', ''], ['gateway', 'API-Gateway', ''], ['dns', 'DNS', ''], ['cdn', 'CDN', ''], ['vpn', 'VPN', ''], ['router', 'Router', '']]],
    ['Daten', [['db', 'Datenbank', ''], ['cache', 'Cache', ''], ['bucket', 'Object Storage', ''], ['storage', 'Dateispeicher', ''], ['backup', 'Backup', ''], ['queue', 'Queue', ''], ['stream', 'Event-Stream', ''], ['events', 'Event-Bus', ''],
      ['dwh', 'Data Warehouse', ''], ['lake', 'Datenplattform', 'Lakehouse'], ['etl', 'Datenpipeline', ''], ['analytics', 'Analytics', ''], ['search', 'Suche', ''], ['ai', 'KI-Dienst', '']]],
    ['Sicherheit und Betrieb', [['waf', 'WAF', ''], ['idp', 'Identity Provider', 'OAuth 2.0 / OIDC'], ['directory', 'Verzeichnis', 'LDAP'], ['vault', 'Secrets', ''], ['monitor', 'Monitoring', ''], ['registry', 'Registry', ''], ['cicd', 'CI/CD', '']]],
    ['Außenwelt', [['actor', 'Akteur', ''], ['partner', 'Externes System', ''], ['saas', 'SaaS-Dienst', ''], ['iot', 'IoT-Gerät', ''], ['mail', 'E-Mail', '']]]
  ]},
  azure: {label: 'Azure', groups: [
    ['Struktur', [zone('azure'), role('az-sub'), role('az-region'), role('az-rg'), role('az-vnet'), role('az-subnet'), role('az-aks'), area('ns', 'Namespace'), role('az-cae'),
      fw('Azure Firewall', 'Azure Firewall', 'afw-neu-01', 'Azure'), fw('Network Security Group', 'Network Security Group', 'nsg-neu-01', 'Azure')]],
    ['Compute', [['vm', 'Virtual Machine', 'Azure Virtual Machines'], ['vm', 'VM Scale Set', 'Azure Virtual Machine Scale Sets'], ['webapp', 'App Service', 'Azure App Service'], ['function', 'Function App', 'Azure Functions'],
      ['service', 'AKS-Workload', 'AKS Deployment'], ['service', 'Container App', 'Azure Container Apps'], ['service', 'Container Instance', 'Azure Container Instances'], ['server', 'Batch', 'Azure Batch'], ['vm', 'Virtual Desktop', 'Azure Virtual Desktop']]],
    ['Netzwerk', [['lb', 'Application Gateway', 'Azure Application Gateway'], ['lb', 'Load Balancer', 'Azure Load Balancer'], ['cdn', 'Front Door', 'Azure Front Door'], ['dns', 'Traffic Manager', 'Azure Traffic Manager'], ['dns', 'DNS-Zone', 'Azure DNS'],
      ['gateway', 'API Management', 'Azure API Management'], ['vpn', 'VPN Gateway', 'Azure VPN Gateway'], ['vpn', 'ExpressRoute', 'Azure ExpressRoute'], ['vpn', 'Private Endpoint', 'Azure Private Link'], ['router', 'NAT Gateway', 'Azure NAT Gateway'],
      ['router', 'Virtual WAN', 'Azure Virtual WAN'], ['proxy', 'Bastion', 'Azure Bastion'], ['waf', 'WAF', 'Azure Web Application Firewall'], ['waf', 'DDoS Protection', 'Azure DDoS Protection']]],
    ['Daten und Speicher', [['db', 'SQL Database', 'Azure SQL Database'], ['db', 'SQL Managed Instance', 'Azure SQL Managed Instance'], ['db', 'Cosmos DB', 'Azure Cosmos DB'], ['db', 'PostgreSQL', 'Azure Database for PostgreSQL'], ['db', 'MySQL', 'Azure Database for MySQL'],
      ['cache', 'Redis Cache', 'Azure Cache for Redis'], ['bucket', 'Storage Account', 'Azure Storage'], ['bucket', 'Blob Storage', 'Azure Blob Storage'], ['lake', 'Data Lake Storage', 'Azure Data Lake Storage Gen2'], ['storage', 'Files', 'Azure Files'],
      ['storage', 'Managed Disk', 'Azure Managed Disks'], ['backup', 'Backup', 'Azure Backup']]],
    ['Integration', [['queue', 'Service Bus', 'Azure Service Bus'], ['stream', 'Event Hubs', 'Azure Event Hubs'], ['events', 'Event Grid', 'Azure Event Grid'], ['workflow', 'Logic App', 'Azure Logic Apps'], ['etl', 'Data Factory', 'Azure Data Factory'],
      ['mail', 'Notification Hubs', 'Azure Notification Hubs'], ['iot', 'IoT Hub', 'Azure IoT Hub']]],
    ['Analytics und KI', [['lake', 'Databricks', 'Azure Databricks'], ['lake', 'Fabric', 'Microsoft Fabric'], ['dwh', 'Synapse Analytics', 'Azure Synapse Analytics'], ['stream', 'Stream Analytics', 'Azure Stream Analytics'], ['analytics', 'Data Explorer', 'Azure Data Explorer'],
      ['lake', 'HDInsight', 'Azure HDInsight'], ['analytics', 'Power BI', 'Microsoft Power BI'], ['directory', 'Purview', 'Microsoft Purview'], ['ai', 'Azure OpenAI', 'Azure OpenAI'], ['ai', 'AI Foundry', 'Azure AI Foundry'],
      ['ai', 'Machine Learning', 'Azure Machine Learning'], ['search', 'AI Search', 'Azure AI Search']]],
    ['Sicherheit und Identität', [['idp', 'Entra ID', 'Microsoft Entra ID'], ['directory', 'Entra Domain Services', 'Microsoft Entra Domain Services'], ['idp', 'Managed Identity', 'Azure Managed Identity'], ['vault', 'Key Vault', 'Azure Key Vault'],
      ['monitor', 'Defender for Cloud', 'Microsoft Defender for Cloud'], ['monitor', 'Sentinel', 'Microsoft Sentinel']]],
    ['Betrieb', [['monitor', 'Azure Monitor', 'Azure Monitor'], ['monitor', 'Log Analytics', 'Azure Log Analytics'], ['monitor', 'Application Insights', 'Azure Application Insights'], ['registry', 'Container Registry', 'Azure Container Registry'],
      ['cicd', 'Azure DevOps', 'Azure DevOps'], ['workflow', 'Automation', 'Azure Automation']]]
  ]},
  aws: {label: 'AWS', groups: [
    ['Struktur', [zone('aws'), role('aws-account'), role('aws-region'), role('aws-az'), role('aws-vpc'), role('aws-subnet'), role('aws-eks'), area('ns', 'Namespace'), role('aws-ecs'),
      fw('Security Group', 'Security Group', 'sg-neu-01', 'AWS'), fw('Network ACL', 'Network ACL', 'nacl-neu-01', 'AWS'), fw('Network Firewall', 'AWS Network Firewall', 'nfw-neu-01', 'AWS')]],
    ['Compute', [['vm', 'EC2', 'Amazon EC2'], ['vm', 'Auto Scaling Group', 'Amazon EC2 Auto Scaling'], ['function', 'Lambda', 'AWS Lambda'], ['service', 'EKS-Workload', 'Amazon EKS Deployment'], ['service', 'ECS-Service', 'Amazon ECS'],
      ['service', 'Fargate-Task', 'AWS Fargate'], ['webapp', 'App Runner', 'AWS App Runner'], ['webapp', 'Elastic Beanstalk', 'AWS Elastic Beanstalk'], ['server', 'Batch', 'AWS Batch']]],
    ['Netzwerk', [['lb', 'ALB', 'Application Load Balancer'], ['lb', 'NLB', 'Network Load Balancer'], ['cdn', 'CloudFront', 'Amazon CloudFront'], ['cdn', 'Global Accelerator', 'AWS Global Accelerator'], ['dns', 'Route 53', 'Amazon Route 53'],
      ['gateway', 'API Gateway', 'Amazon API Gateway'], ['router', 'Transit Gateway', 'AWS Transit Gateway'], ['router', 'NAT Gateway', 'NAT Gateway'], ['router', 'Internet Gateway', 'Internet Gateway'], ['vpn', 'Site-to-Site VPN', 'AWS Site-to-Site VPN'],
      ['vpn', 'Direct Connect', 'AWS Direct Connect'], ['vpn', 'VPC Endpoint', 'AWS PrivateLink'], ['waf', 'WAF', 'AWS WAF'], ['waf', 'Shield', 'AWS Shield']]],
    ['Daten und Speicher', [['db', 'RDS', 'Amazon RDS'], ['db', 'Aurora', 'Amazon Aurora'], ['db', 'DynamoDB', 'Amazon DynamoDB'], ['db', 'DocumentDB', 'Amazon DocumentDB'], ['cache', 'ElastiCache', 'Amazon ElastiCache'], ['bucket', 'S3', 'Amazon S3'],
      ['storage', 'EFS', 'Amazon EFS'], ['storage', 'EBS', 'Amazon EBS'], ['storage', 'FSx', 'Amazon FSx'], ['backup', 'Backup', 'AWS Backup']]],
    ['Integration', [['queue', 'SQS', 'Amazon SQS'], ['mail', 'SNS', 'Amazon SNS'], ['events', 'EventBridge', 'Amazon EventBridge'], ['stream', 'Kinesis Data Streams', 'Amazon Kinesis Data Streams'], ['stream', 'MSK', 'Amazon MSK'],
      ['stream', 'Data Firehose', 'Amazon Data Firehose'], ['queue', 'Amazon MQ', 'Amazon MQ'], ['workflow', 'Step Functions', 'AWS Step Functions'], ['mail', 'SES', 'Amazon SES'], ['iot', 'IoT Core', 'AWS IoT Core']]],
    ['Analytics und KI', [['dwh', 'Redshift', 'Amazon Redshift'], ['etl', 'Glue', 'AWS Glue'], ['analytics', 'Athena', 'Amazon Athena'], ['lake', 'EMR', 'Amazon EMR'], ['lake', 'Lake Formation', 'AWS Lake Formation'], ['lake', 'Databricks', 'Databricks on AWS'],
      ['search', 'OpenSearch', 'Amazon OpenSearch Service'], ['analytics', 'QuickSight', 'Amazon QuickSight'], ['ai', 'SageMaker', 'Amazon SageMaker AI'], ['ai', 'Bedrock', 'Amazon Bedrock']]],
    ['Sicherheit und Identität', [['idp', 'IAM', 'AWS IAM'], ['idp', 'IAM Identity Center', 'AWS IAM Identity Center'], ['idp', 'Cognito', 'Amazon Cognito'], ['directory', 'Directory Service', 'AWS Directory Service'], ['vault', 'KMS', 'AWS KMS'],
      ['vault', 'Secrets Manager', 'AWS Secrets Manager'], ['vault', 'Certificate Manager', 'AWS Certificate Manager'], ['monitor', 'GuardDuty', 'Amazon GuardDuty'], ['monitor', 'Security Hub', 'AWS Security Hub']]],
    ['Betrieb', [['monitor', 'CloudWatch', 'Amazon CloudWatch'], ['monitor', 'CloudTrail', 'AWS CloudTrail'], ['registry', 'ECR', 'Amazon ECR'], ['cicd', 'CodePipeline', 'AWS CodePipeline'], ['cicd', 'CloudFormation', 'AWS CloudFormation'],
      ['workflow', 'Systems Manager', 'AWS Systems Manager']]]
  ]},
  gcp: {label: 'Google Cloud', groups: [
    ['Struktur', [zone('gcp'), role('gcp-folder'), role('gcp-project'), role('gcp-region'), role('gcp-vpc'), role('gcp-subnet'), role('gcp-gke'), area('ns', 'Namespace'),
      fw('VPC-Firewallregeln', 'VPC-Firewallregeln', 'fw-vpc-neu-01', 'Google Cloud'), fw('Cloud NGFW', 'Cloud Next Generation Firewall', 'ngfw-neu-01', 'Google Cloud')]],
    ['Compute', [['vm', 'Compute Engine', 'Compute Engine'], ['vm', 'Instance Group', 'Managed Instance Group'], ['service', 'Cloud Run', 'Cloud Run'], ['function', 'Cloud Run Function', 'Cloud Run Functions'], ['service', 'GKE-Workload', 'GKE Deployment'],
      ['webapp', 'App Engine', 'App Engine'], ['server', 'Batch', 'Batch']]],
    ['Netzwerk', [['lb', 'Load Balancer', 'Cloud Load Balancing'], ['cdn', 'Cloud CDN', 'Cloud CDN'], ['dns', 'Cloud DNS', 'Cloud DNS'], ['gateway', 'Apigee', 'Apigee'], ['gateway', 'API Gateway', 'API Gateway'], ['router', 'Cloud NAT', 'Cloud NAT'],
      ['router', 'Cloud Router', 'Cloud Router'], ['vpn', 'Cloud VPN', 'Cloud VPN'], ['vpn', 'Interconnect', 'Cloud Interconnect'], ['vpn', 'Private Service Connect', 'Private Service Connect'], ['waf', 'Cloud Armor', 'Google Cloud Armor'],
      ['proxy', 'Identity-Aware Proxy', 'Identity-Aware Proxy']]],
    ['Daten und Speicher', [['db', 'Cloud SQL', 'Cloud SQL'], ['db', 'AlloyDB', 'AlloyDB for PostgreSQL'], ['db', 'Spanner', 'Spanner'], ['db', 'Firestore', 'Firestore'], ['db', 'Bigtable', 'Bigtable'], ['cache', 'Memorystore', 'Memorystore'],
      ['bucket', 'Cloud Storage', 'Cloud Storage'], ['storage', 'Filestore', 'Filestore'], ['storage', 'Persistent Disk', 'Persistent Disk'], ['backup', 'Backup and DR', 'Backup and DR Service']]],
    ['Integration', [['queue', 'Pub/Sub', 'Pub/Sub'], ['events', 'Eventarc', 'Eventarc'], ['workflow', 'Workflows', 'Workflows'], ['queue', 'Cloud Tasks', 'Cloud Tasks'], ['workflow', 'Cloud Scheduler', 'Cloud Scheduler']]],
    ['Analytics und KI', [['dwh', 'BigQuery', 'BigQuery'], ['etl', 'Dataflow', 'Dataflow'], ['lake', 'Dataproc', 'Dataproc'], ['etl', 'Data Fusion', 'Cloud Data Fusion'], ['workflow', 'Composer', 'Cloud Composer'], ['lake', 'Dataplex', 'Dataplex'],
      ['lake', 'Databricks', 'Databricks on Google Cloud'], ['analytics', 'Looker', 'Looker'], ['ai', 'Vertex AI', 'Vertex AI'], ['search', 'Vertex AI Search', 'Vertex AI Search']]],
    ['Sicherheit und Identität', [['idp', 'Cloud IAM', 'Identity and Access Management'], ['idp', 'Identity Platform', 'Identity Platform'], ['directory', 'Cloud Identity', 'Cloud Identity'], ['vault', 'Cloud KMS', 'Cloud Key Management Service'],
      ['vault', 'Secret Manager', 'Secret Manager'], ['monitor', 'Security Command Center', 'Security Command Center']]],
    ['Betrieb', [['monitor', 'Cloud Monitoring', 'Cloud Monitoring'], ['monitor', 'Cloud Logging', 'Cloud Logging'], ['registry', 'Artifact Registry', 'Artifact Registry'], ['cicd', 'Cloud Build', 'Cloud Build'], ['cicd', 'Cloud Deploy', 'Cloud Deploy']]]
  ]},
  k8s: {label: 'Kubernetes / OpenShift', groups: [
    ['Struktur', [area('cluster', 'Cluster'), area('ns', 'Namespace'), fw('NetworkPolicy', 'NetworkPolicy', 'netpol-neu-01', 'Kubernetes')]],
    ['Workloads', [['service', 'Deployment', 'Kubernetes Deployment'], ['service', 'StatefulSet', 'Kubernetes StatefulSet'], ['service', 'DaemonSet', 'Kubernetes DaemonSet'], ['workflow', 'CronJob', 'Kubernetes CronJob'], ['service', 'Operator', 'OLM']]],
    ['Netzwerk', [['lb', 'Service', 'ClusterIP'], ['gateway', 'Ingress / Route', 'OpenShift Route'], ['proxy', 'Service Mesh', 'Istio'], ['idp', 'OAuth-Proxy', 'Sidecar']]],
    ['Speicher und Konfiguration', [['storage', 'Persistent Volume', 'CSI'], ['vault', 'Secret', 'Kubernetes Secret']]],
    ['Betrieb', [['monitor', 'Prometheus', 'Monitoring-Stack'], ['cicd', 'Argo CD', 'GitOps'], ['registry', 'Registry', 'Container-Registry']]]
  ]},
  prod: {label: 'Verbreitete Produkte', groups: [
    ['Daten', [['lake', 'Databricks', 'Databricks'], ['dwh', 'Snowflake', 'Snowflake'], ['stream', 'Kafka', 'Apache Kafka'], ['stream', 'Confluent Cloud', 'Confluent Cloud'], ['lake', 'Spark', 'Apache Spark'], ['workflow', 'Airflow', 'Apache Airflow'],
      ['etl', 'dbt', 'dbt'], ['db', 'PostgreSQL', 'PostgreSQL'], ['db', 'Oracle DB', 'Oracle Database'], ['db', 'SQL Server', 'Microsoft SQL Server'], ['db', 'MongoDB', 'MongoDB'], ['cache', 'Redis', 'Redis'], ['search', 'Elasticsearch', 'Elasticsearch'],
      ['queue', 'RabbitMQ', 'RabbitMQ'], ['bucket', 'MinIO', 'MinIO'], ['analytics', 'Tableau', 'Tableau']]],
    ['Netzwerk und Identität', [['proxy', 'NGINX', 'NGINX'], ['lb', 'HAProxy', 'HAProxy'], ['proxy', 'Traefik', 'Traefik'], ['gateway', 'Kong', 'Kong Gateway'], ['cdn', 'Cloudflare', 'Cloudflare'], ['idp', 'Keycloak', 'Keycloak'], ['idp', 'Okta', 'Okta'],
      ['directory', 'Active Directory', 'Microsoft Active Directory'], ['vault', 'Vault', 'HashiCorp Vault']]],
    ['Betrieb', [['cicd', 'GitHub', 'GitHub Actions'], ['cicd', 'GitLab', 'GitLab CI/CD'], ['cicd', 'Jenkins', 'Jenkins'], ['cicd', 'Terraform', 'Terraform'], ['registry', 'Harbor', 'Harbor'], ['monitor', 'Grafana', 'Grafana'], ['monitor', 'Splunk', 'Splunk'],
      ['monitor', 'Datadog', 'Datadog'], ['monitor', 'Elastic Stack', 'Elastic Stack']]],
    ['Anwendungen', [['server', 'SAP S/4HANA', 'SAP S/4HANA'], ['saas', 'Salesforce', 'Salesforce'], ['saas', 'ServiceNow', 'ServiceNow'], ['saas', 'Microsoft 365', 'Microsoft 365']]]
  ]},
  am: {label: 'ArchiMate', groups: [
    ['Technology', [['server', 'Node', 'ArchiMate · Technology'], ['db', 'System Software', 'ArchiMate · Technology'], ['lb', 'Technology Service', 'ArchiMate · Technology'], ['bucket', 'Artifact', 'ArchiMate · Technology'], ['gateway', 'Technology Interface', 'ArchiMate · Technology']]],
    ['Application und Business', [['service', 'Application Component', 'ArchiMate · Application'], ['saas', 'Application Service', 'ArchiMate · Application'], ['actor', 'Business Actor', 'ArchiMate · Business']]]
  ]}
};

const isNode = it => Array.isArray(it);
/** Beschriftung einer Schablone in der Palette. */
export const stencilLabel = it => (isNode(it) ? it[1] : it.label);
/** Symbol und Farbvariable einer Schablone: [Symbolname, CSS-Variable]. */
export function stencilLook(it) {
  if (isNode(it)) return [TYPES[it[0]].icon, 'c-' + TYPES[it[0]].cat];
  if (it.k === 'fw') return ['firewall', 'fw-ic'];
  return [it.k, it.prov ? 'p-' + it.prov : 'ink-2'];
}

/** Die Gruppen eines Satzes mit einer Kennung je Schablone: [[Gruppe, [[Kennung, Schablone]]]]. Die Kennung ist „Satz:Nummer“. */
export function setGroups(key) {
  let i = 0;
  return SETS[key].groups.map(([label, items]) => [label, items.map(it => [`${key}:${i++}`, it])]);
}
/** Schablone zu einer Kennung aus setGroups(). */
export function stencil(ref) {
  const [key, i] = String(ref).split(':');
  return SETS[key] ? SETS[key].groups.flatMap(g => g[1])[+i] || null : null;
}
/** Sucht über alle Sätze in Name und Technologie. Liefert Gruppen wie setGroups(), eine je Satz mit Treffern. */
export function searchStencils(query) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hit = it => { const text = (isNode(it) ? `${it[1]} ${it[2]} ${TYPES[it[0]].label}` : `${it.label} ${it.kind || ''}`).toLowerCase(); return words.every(w => text.includes(w)); };
  return Object.keys(SETS).map(key => [SETS[key].label, setGroups(key).flatMap(g => g[1]).filter(([, it]) => hit(it))]).filter(g => g[1].length);
}
