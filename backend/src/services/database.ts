import db from '../config/sqlite';
import { TableInfo, ColumnInfo, QueryResult, FilterOption, SortOption } from '@ai-data-assistant/shared';
import logger from '../config/logger';

export class DatabaseService {
  async getTables(): Promise<TableInfo[]> {
    try {
      const rows = db.prepare(`
        SELECT name FROM sqlite_master
        WHERE type='table' AND name NOT LIKE 'sqlite_%'
        ORDER BY name
      `).all() as { name: string }[];

      const tables: TableInfo[] = [];

      for (const row of rows) {
        const columns = await this.getTableColumns(row.name);
        tables.push({
          name: row.name,
          schema: 'public',
          columns,
          primaryKey: columns.filter(c => c.isPrimaryKey).map(c => c.name)
        });
      }

      return tables;
    } catch (error) {
      logger.error('Error fetching tables:', error);
      throw new Error('Failed to fetch tables');
    }
  }

  async getTableColumns(tableName: string): Promise<ColumnInfo[]> {
    try {
      const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all() as {
        name: string;
        type: string;
        notnull: number;
        pk: number;
      }[];

      return rows.map(row => ({
        name: row.name,
        type: row.type.toLowerCase() || 'text',
        nullable: row.notnull === 0,
        isPrimaryKey: row.pk > 0
      }));
    } catch (error) {
      logger.error(`Error fetching columns for table ${tableName}:`, error);
      throw new Error(`Failed to fetch columns for table ${tableName}`);
    }
  }

  async executeQuery(
    tableName: string,
    filters: FilterOption[] = [],
    sorts: SortOption[] = [],
    page = 1,
    pageSize = 50,
    searchQuery?: string
  ): Promise<QueryResult> {
    try {
      const startTime = Date.now();

      const conditions: string[] = [];
      const params: any[] = [];

      filters.forEach(filter => {
        switch (filter.operator) {
          case 'eq':
            conditions.push(`"${filter.column}" = ?`);
            params.push(filter.value);
            break;
          case 'neq':
            conditions.push(`"${filter.column}" != ?`);
            params.push(filter.value);
            break;
          case 'gt':
            conditions.push(`"${filter.column}" > ?`);
            params.push(filter.value);
            break;
          case 'gte':
            conditions.push(`"${filter.column}" >= ?`);
            params.push(filter.value);
            break;
          case 'lt':
            conditions.push(`"${filter.column}" < ?`);
            params.push(filter.value);
            break;
          case 'lte':
            conditions.push(`"${filter.column}" <= ?`);
            params.push(filter.value);
            break;
          case 'like':
            conditions.push(`"${filter.column}" LIKE ?`);
            params.push(`%${filter.value}%`);
            break;
          case 'in':
            const placeholders = (filter.value as any[]).map(() => '?').join(',');
            conditions.push(`"${filter.column}" IN (${placeholders})`);
            params.push(...filter.value);
            break;
        }
      });

      if (searchQuery) {
        const columns = await this.getTableColumns(tableName);
        const textCols = columns.filter(c => c.type.includes('text') || c.type.includes('char'));
        if (textCols.length > 0) {
          const orParts = textCols.map(c => `"${c.name}" LIKE ?`);
          conditions.push(`(${orParts.join(' OR ')})`);
          textCols.forEach(() => params.push(`%${searchQuery}%`));
        }
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const orderBy = sorts.length > 0
        ? `ORDER BY ${sorts.map(s => `"${s.column}" ${s.direction.toUpperCase()}`).join(', ')}`
        : '';
      const offset = (page - 1) * pageSize;

      const countRow = db.prepare(`SELECT COUNT(*) as count FROM "${tableName}" ${where}`).get(...params) as { count: number };
      const data = db.prepare(`SELECT * FROM "${tableName}" ${where} ${orderBy} LIMIT ? OFFSET ?`).all(...params, pageSize, offset) as Record<string, any>[];

      const executionTime = Date.now() - startTime;

      return {
        data,
        count: countRow.count,
        query: `SELECT * FROM "${tableName}" ${where} ${orderBy} LIMIT ${pageSize} OFFSET ${offset}`,
        executionTime
      };
    } catch (error) {
      logger.error('Error executing query:', error);
      throw new Error('Failed to execute query');
    }
  }

  async executeRawSQL(sqlQuery: string): Promise<QueryResult> {
    try {
      const startTime = Date.now();
      const data = db.prepare(sqlQuery).all() as Record<string, any>[];
      const executionTime = Date.now() - startTime;

      return {
        data,
        count: data.length,
        query: sqlQuery,
        executionTime
      };
    } catch (error) {
      logger.error('Error executing raw SQL:', error);
      throw new Error('Failed to execute raw SQL');
    }
  }

  async getTableSample(tableName: string, sampleSize = 5): Promise<Record<string, any>[]> {
    try {
      return db.prepare(`SELECT * FROM "${tableName}" LIMIT ?`).all(sampleSize) as Record<string, any>[];
    } catch (error) {
      logger.error(`Error fetching sample data for table ${tableName}:`, error);
      throw new Error(`Failed to fetch sample data for table ${tableName}`);
    }
  }
}
