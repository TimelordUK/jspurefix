import 'reflect-metadata'

import * as fs from 'fs'
import * as path from 'path'
import { FixDefinitions } from '../../dictionary/definition'
import { StringDuplex, StringDuplexTraits } from '../../transport'
import { JsFixConfig } from '../../config'
import { AsciiChars } from '../../buffer/ascii'
import { FiXmlParser } from '../../buffer/fixml'
import { DefinitionFactory } from '../../util'

const root: string = path.join(__dirname, '../../../data')
let definitions: FixDefinitions

beforeAll(async () => {
  definitions = await new DefinitionFactory().getDefinitions('repofixml')
}, 45000)

// the http acceptor holds one parser per session and pushes each POST body into it.
test('successive documents pushed to one stream are each parsed', async () => {
  const fixml = fs.readFileSync(path.join(root, 'examples/FIXML/cme/ur/logon/fix.xml'), 'utf8').trim()
  const withDeclaration = fixml.startsWith('<?xml') ? fixml : `<?xml version="1.0" encoding="UTF-8"?>${fixml}`
  const bare = withDeclaration.replace(/^<\?xml[^>]*\?>\s*/, '')
  const duplex = new StringDuplex('', StringDuplexTraits.None)
  const config = new JsFixConfig(null, definitions, require(path.join(root, 'session/test-initiator.json')), AsciiChars.Pipe)
  const parser = new FiXmlParser(config, duplex.readable)
  const received: string[] = []
  const errors: Error[] = []
  parser.on('msg', (type: string) => { received.push(type) })
  parser.on('error', (e: Error) => { errors.push(e) })
  for (const body of [withDeclaration, withDeclaration, bare, bare]) {
    duplex.readable.push(body)
    await new Promise(resolve => { setImmediate(resolve) })
  }
  expect(errors).toEqual([])
  expect(received).toEqual(['UserReq', 'UserReq', 'UserReq', 'UserReq'])
})
