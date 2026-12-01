import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import {Construct} from 'constructs';
import {Workload} from '../utils/workload';
import {pinLogicalId} from '../utils/override-logical-ids';

export const CatalogTableIndexes = ["AlbumIndex", "ReverseLocationIndex", "ReverseGrantIndex", "RefreshTokenExpiration", "AlbumViewByAlbumIndex", "MediaByTagIndex", "TagsByOwnerIndex"];

export interface CatalogStoreConstructProps {
    environmentName: string;
    production: boolean;
}

export class CatalogStoreConstruct extends Construct {
    public readonly table: dynamodb.TableV2;

    constructor(scope: Construct, id: string, props: CatalogStoreConstructProps) {
        super(scope, id);

        const prefix = `dphoto-${props.environmentName}`;
        const tableName = `${prefix}-index`;

        this.table = new dynamodb.TableV2(this, 'CatalogTable', {
            tableName: tableName,
            partitionKey: {
                name: 'PK',
                type: dynamodb.AttributeType.STRING
            },
            sortKey: {
                name: 'SK',
                type: dynamodb.AttributeType.STRING
            },
            billing: dynamodb.Billing.onDemand(),
            removalPolicy: props.production ? cdk.RemovalPolicy.RETAIN : cdk.RemovalPolicy.DESTROY,
            pointInTimeRecoverySpecification: {
                pointInTimeRecoveryEnabled: props.production
            },
            deletionProtection: props.production,
            globalSecondaryIndexes: [
                {
                    indexName: 'AlbumIndex',
                    partitionKey: {
                        name: 'AlbumIndexPK',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'AlbumIndexSK',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.ALL
                },
                {
                    indexName: 'ReverseLocationIndex',
                    partitionKey: {
                        name: 'LocationKeyPrefix',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'LocationId',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.ALL
                },
                {
                    indexName: 'ReverseGrantIndex',
                    partitionKey: {
                        name: 'ResourceOwner',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'SK',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.ALL
                },
                {
                    indexName: 'RefreshTokenExpiration',
                    partitionKey: {
                        name: 'SK',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'AbsoluteExpiryTime',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.INCLUDE,
                    nonKeyAttributes: ['PK']
                },
                {
                    indexName: 'AlbumViewByAlbumIndex',
                    partitionKey: {
                        name: 'AlbumViewIndexPK',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'SK',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.ALL
                },
                {
                    indexName: 'MediaByTagIndex',
                    partitionKey: {
                        name: 'MediaByTagPK',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'MediaByTagSK',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.KEYS_ONLY
                },
                {
                    indexName: 'TagsByOwnerIndex',
                    partitionKey: {
                        name: 'TagsByOwnerPK',
                        type: dynamodb.AttributeType.STRING
                    },
                    sortKey: {
                        name: 'TagsByOwnerSK',
                        type: dynamodb.AttributeType.STRING
                    },
                    projectionType: dynamodb.ProjectionType.KEYS_ONLY
                }
            ],
        });
        pinLogicalId(this.table, "CatalogStoreCatalogTable874E34D1");
    }

    public grantCatalogReadAccess(workload: Workload): void {
        this.table.grantReadData(workload.role);
        workload.function?.addEnvironment("CATALOG_TABLE_NAME", this.table.tableName);
    }

    public grantCatalogReadWriteAccess(workload: Workload): void {
        this.table.grantReadWriteData(workload.role);
        workload.function?.addEnvironment("CATALOG_TABLE_NAME", this.table.tableName);
    }
}
