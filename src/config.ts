/**
 * Configuration Manager for Coolify MCP Server
 * Handles loading, validation, and storage of Coolify credentials
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { CoolifyConfig } from './types.js';

const CONFIG_DIR = join(homedir(), '.coolify-mcp');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');

export class ConfigManager {
  private config: CoolifyConfig | null = null;

  /**
   * Load configuration from file or environment variables
   */
  load(): CoolifyConfig | null {
    // Try environment variables first
    if (process.env.COOLIFY_URL && process.env.COOLIFY_API_KEY) {
      this.config = {
        url: process.env.COOLIFY_URL,
        apiKey: process.env.COOLIFY_API_KEY,
      };
      return this.config;
    }

    // Try config file
    if (existsSync(CONFIG_FILE)) {
      try {
        const data = readFileSync(CONFIG_FILE, 'utf-8');
        this.config = JSON.parse(data);
        return this.config;
      } catch (error) {
        console.error('Failed to load config file:', error);
      }
    }

    return null;
  }

  /**
   * Save configuration to file
   */
  save(config: CoolifyConfig): void {
    try {
      // Create config directory if it doesn't exist
      if (!existsSync(CONFIG_DIR)) {
        const fs = require('fs');
        fs.mkdirSync(CONFIG_DIR, { recursive: true });
      }

      // Validate and normalize URL
      config.url = this.normalizeUrl(config.url);

      writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
      this.config = config;
    } catch (error) {
      throw new Error(`Failed to save config: ${error}`);
    }
  }

  /**
   * Get current configuration
   */
  get(): CoolifyConfig {
    if (!this.config) {
      this.config = this.load();
    }

    if (!this.config) {
      throw new Error(
        'Coolify not configured. Please use configure_coolify tool or set COOLIFY_URL and COOLIFY_API_KEY environment variables.'
      );
    }

    return this.config;
  }

  /**
   * Check if configuration exists
   */
  isConfigured(): boolean {
    return this.config !== null || this.load() !== null;
  }

  /**
   * Validate configuration
   */
  validate(config: CoolifyConfig): { valid: boolean; error?: string } {
    if (!config.url || typeof config.url !== 'string') {
      return { valid: false, error: 'URL is required and must be a string' };
    }

    if (!config.apiKey || typeof config.apiKey !== 'string') {
      return { valid: false, error: 'API key is required and must be a string' };
    }

    // Validate URL format
    try {
      const url = new URL(config.url);
      if (!url.protocol.startsWith('http')) {
        return { valid: false, error: 'URL must use HTTP or HTTPS protocol' };
      }
    } catch (error) {
      return { valid: false, error: 'Invalid URL format' };
    }

    // Validate API key format (basic check)
    if (config.apiKey.length < 20) {
      return {
        valid: false,
        error: 'API key appears to be invalid (too short)',
      };
    }

    return { valid: true };
  }

  /**
   * Normalize URL by removing trailing slashes
   */
  private normalizeUrl(url: string): string {
    return url.replace(/\/+$/, '');
  }

  /**
   * Clear configuration
   */
  clear(): void {
    this.config = null;
    if (existsSync(CONFIG_FILE)) {
      const fs = require('fs');
      fs.unlinkSync(CONFIG_FILE);
    }
  }
}

// Singleton instance
export const configManager = new ConfigManager();
