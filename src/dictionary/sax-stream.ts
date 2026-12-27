import { Writable } from 'stream'
import { SAXOptions, SAXParser } from 'sax'

/**
 * A node Writable over the sax parser, re-emitting parser callbacks as events.
 * sax 2 dropped createStream() in favour of a WHATWG WritableStream, which can
 * neither be the target of pipe() nor have more than one listener per event.
 *
 * 'data' carries each chunk once it has been parsed; 'ready' means the whole
 * document has been parsed.  The first parse error fails the stream.
 */
export class SAXStream extends Writable {
  public readonly parser: SAXParser
  private failure: Error | null = null

  constructor (strict: boolean = true, opt: SAXOptions = {}) {
    super({ decodeStrings: false })
    const p = new SAXParser(strict, opt)
    this.parser = p
    p.onopentag = (node) => { this.emit('opentag', node) }
    p.onclosetag = (name) => { this.emit('closetag', name) }
    p.ontext = (text) => { this.emit('text', text) }
    p.onerror = (e) => {
      this.failure ??= e
      p.resume()
    }
  }

  public _write (chunk: Buffer | string, _encoding: BufferEncoding, callback: (error?: Error | null) => void): void {
    this.step(() => {
      this.parser.write(chunk)
      this.emit('data', chunk)
    }, callback)
  }

  public _final (callback: (error?: Error | null) => void): void {
    this.step(() => {
      this.parser.close()
      if (!this.failure) this.emit('ready')
    }, callback)
  }

  private step (action: () => void, callback: (error?: Error | null) => void): void {
    try {
      action()
    } catch (e) {
      this.failure ??= e as Error
    }
    callback(this.failure)
  }
}
