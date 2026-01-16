
type LogLevel = 'info' | 'error' | 'success';

interface LogEntry {
  timestamp: string;
  message: string;
  level: LogLevel;
}

class LoggerService {
  private logs: LogEntry[] = [];
  private listeners: ((logs: LogEntry[]) => void)[] = [];

  add(message: string, level: LogLevel = 'info') {
    const entry = {
      timestamp: new Date().toLocaleTimeString(),
      message,
      level
    };
    this.logs = [entry, ...this.logs].slice(0, 50); // Mantenim els darrers 50
    this.notify();
    console.log(`[${entry.timestamp}] [${level.toUpperCase()}] ${message}`);
  }

  subscribe(listener: (logs: LogEntry[]) => void) {
    this.listeners.push(listener);
    listener(this.logs);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l(this.logs));
  }

  getLogs() {
    return this.logs;
  }
}

export const logger = new LoggerService();
