import { describe, expect, test } from 'bun:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  normalizeConfigs,
  normalizeEnvText,
  normalizeRepos,
  normalizeServer,
  normalizeUrl,
  readEnv,
} from '../../tooling/lib/env.mjs'
import { inspectCredential, parsePublicKey } from '../../tooling/lib/ssh.mjs'

describe('normalizeEnvText', () => {
  test('裸键写地址 + 同表子键写身份时，裸键改写成 .url', () => {
    const text = [
      '[repos]',
      "cnb = 'https://cnb.cool/a/b'",
      "cnb.user = 'hutolu'",
      "github = 'https://github.com/a/b'",
      "github.email = 'x@y.z'",
    ].join('\n')
    expect(normalizeEnvText(text)).toBe(
      [
        '[repos]',
        "cnb.url = 'https://cnb.cool/a/b'",
        "cnb.user = 'hutolu'",
        "github.url = 'https://github.com/a/b'",
        "github.email = 'x@y.z'",
      ].join('\n'),
    )
  })

  test('没有同名子键的裸键保持原样（纯地址写法不受影响）', () => {
    const text = ["[repos]", "cnb = 'https://cnb.cool/a/b'", '', '[configs]', "core.local = 'x.json'"].join('\n')
    expect(normalizeEnvText(text)).toBe(text)
  })

  test('子表与裸键不同名时不改写（[configs] 的 core 不会被 [repos] 的 core 带歪）', () => {
    const text = ['[repos]', "core = 'https://x'", '', '[configs]', "core.local = 'x.json'"].join('\n')
    expect(normalizeEnvText(text)).toBe(text)
  })

  test('子键写在裸键之前也照样改写', () => {
    const text = ['[repos]', "cnb.user = 'hutolu'", "cnb = 'https://cnb.cool/a/b'"].join('\n')
    expect(normalizeEnvText(text)).toContain("cnb.url = 'https://cnb.cool/a/b'")
  })
})

describe('normalizeRepos', () => {
  test('地址去尾斜杠与 .git，身份字段归一', () => {
    const repos = normalizeRepos({
      cnb: { url: 'https://cnb.cool/a/b/', user: ' hutolu ', email: 'x@y.z' },
      github: { url: 'https://github.com/a/b.git', name: 'alias', token: 'ssh-ed25519 AAA' },
    })
    expect(repos.cnb).toEqual({ url: 'https://cnb.cool/a/b', user: 'hutolu', email: 'x@y.z', token: '', branch: '' })
    expect(repos.github.url).toBe('https://github.com/a/b')
    expect(repos.github.user).toBe('alias')
    expect(repos.github.token).toBe('ssh-ed25519 AAA')
  })

  test('整条只有地址的老写法按 url 处理', () => {
    expect(normalizeRepos({ cnb: 'https://cnb.cool/a/b' })).toEqual({
      cnb: { url: 'https://cnb.cool/a/b', user: '', email: '', token: '', branch: '' },
    })
  })

  test('地址为空的渠道直接丢弃', () => {
    expect(normalizeRepos({ cnb: { url: '' }, github: '  ' })).toEqual({})
  })
})

describe('normalizeUrl', () => {
  test('尾斜杠 / .git / 空白都被吃掉', () => {
    expect(normalizeUrl(' https://github.com/a/b/ ')).toBe('https://github.com/a/b')
    expect(normalizeUrl('https://github.com/a/b.git')).toBe('https://github.com/a/b')
    expect(normalizeUrl(undefined)).toBe('')
  })
})

describe('normalizeConfigs', () => {
  test('只保留 core / script 的 local / remote', () => {
    const configs = normalizeConfigs({
      core: { local: 'a.json', remote: 'https://x/data.json', junk: 'nope' },
      script: { remote: 'https://x/scripts/<id>.json' },
      other: { local: 'nope' },
    })
    expect(configs).toEqual({
      core: { local: 'a.json', remote: 'https://x/data.json' },
      script: { remote: 'https://x/scripts/<id>.json' },
    })
  })
})

describe('normalizeServer', () => {
  test('host 与数字端口原样保留', () => {
    expect(normalizeServer({ host: '127.0.0.1', port: 8787 })).toEqual({ host: '127.0.0.1', port: 8787 })
  })

  test('字符串端口转数字，0 = 随机端口也算合法', () => {
    expect(normalizeServer({ port: ' 8799 ' })).toEqual({ port: 8799 })
    expect(normalizeServer({ port: 0 })).toEqual({ port: 0 })
  })

  test('越界 / 非法端口被丢弃，交给调用方回落默认', () => {
    expect(normalizeServer({ port: 70000 })).toEqual({})
    expect(normalizeServer({ port: -1 })).toEqual({})
    expect(normalizeServer({ port: 'abc' })).toEqual({})
    expect(normalizeServer({ port: 1.5 })).toEqual({})
  })

  test('缺段或空段返回空对象', () => {
    expect(normalizeServer(undefined)).toEqual({})
    expect(normalizeServer({ host: '  ' })).toEqual({})
  })
})

describe('readEnv', () => {
  test('新格式（点号分组）整份可读，裸键也能解析', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'htl-env-')), '.env.toml')
    fs.writeFileSync(
      file,
      [
        '[repos]',
        "github = 'https://github.com/a/b'",
        "github.user = 'hutolu'",
        "github.email = 'x@y.z'",
        '',
        '[configs]',
        "core.local = 'a.json'",
        "core.remote = 'https://x/data.json'",
      ].join('\n'),
      'utf8',
    )
    const env = readEnv(file)
    expect(env.repos.github).toEqual({ url: 'https://github.com/a/b', user: 'hutolu', email: 'x@y.z' })
    expect(env.configs.core).toEqual({ local: 'a.json', remote: 'https://x/data.json' })
  })
})

describe('ssh 凭据核对', () => {
  test('拆解公钥：类型 / blob / 注释', () => {
    expect(parsePublicKey('ssh-ed25519 AAAA test@host')).toEqual({ type: 'ssh-ed25519', blob: 'AAAA', comment: 'test@host' })
    expect(parsePublicKey('ghp_token')).toBeNull()
  })

  test('空凭据 / PAT / 本机没有的公钥分别给出不同结论', () => {
    expect(inspectCredential('').state).toBe('none')
    expect(inspectCredential('ghp_abcdef').state).toBe('unused')
    expect(inspectCredential('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA x').state).toBe('missing')
  })

  test('公钥在本机 ~/.ssh 里能找到对应私钥时判定为 ok', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'htl-ssh-'))
    fs.mkdirSync(path.join(home, '.ssh'))
    fs.writeFileSync(path.join(home, '.ssh', 'id_test.pub'), 'ssh-ed25519 AAAABLOB test@host\n', 'utf8')
    const result = inspectCredential('ssh-ed25519 AAAABLOB test@host', { home })
    expect(result.state).toBe('ok')
    expect(result.file).toContain('id_test.pub')
  })
})
