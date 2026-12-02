import { describe, expect, test } from 'bun:test'
import { contentIds, entityIds } from '../../scripts/VideoParseExt/src/core/ids'

describe('contentIds', () => {
  test('B 站 BV / av / cv / 短码', () => {
    expect(contentIds('bilibili', 'BV1GJ411x7h7')).toEqual({ id: 'av80433022', code: 'BV1GJ411x7h7' })
    expect(contentIds('bilibili', 'AV170001')).toEqual({ id: 'av170001', code: 'BV17x411w7KC' })
    expect(contentIds('bilibili', 'av170001')).toEqual({ id: 'av170001', code: 'BV17x411w7KC' })
    expect(contentIds('bilibili', 'cv123456')).toEqual({ id: 'cv123456', code: 'cv123456' })
    expect(contentIds('bilibili', 'abc123')).toEqual({ id: 'abc123', code: 'abc123' })
  })

  test('Telegram 公开频道与私有频道保留整串 ID', () => {
    expect(contentIds('telegram', 'example/42')).toEqual({ id: 'example/42', code: 'example' })
    expect(contentIds('telegram', 'c/12345/42')).toEqual({ id: 'c/12345/42', code: '12345' })
  })

  test('微博 fid 与单形态平台', () => {
    expect(contentIds('weibo', '1034:123456')).toEqual({ id: '1034:123456', code: '123456' })
    expect(contentIds('douyin', '1234567890')).toEqual({ id: '1234567890', code: '1234567890' })
    expect(contentIds('tencent', 'z0035momgj3')).toEqual({ id: 'z0035momgj3', code: 'z0035momgj3' })
    expect(contentIds('xiaohongshu', '6913308b0000000003036bbb')).toEqual({
      id: '6913308b0000000003036bbb',
      code: '6913308b0000000003036bbb',
    })
  })

  test('空值返回空串', () => {
    expect(contentIds('bilibili', '')).toEqual({ id: '', code: '' })
    expect(contentIds(null, '  ')).toEqual({ id: '', code: '' })
  })
})

describe('entityIds', () => {
  test('默认 id 与 code 都取平台原值', () => {
    expect(entityIds('bilibili', '123456', 'user')).toEqual({ id: '123456', code: '123456' })
    expect(entityIds('twitter', 'example', 'user')).toEqual({ id: 'example', code: 'example' })
    expect(entityIds('telegram', 'durov', 'collection')).toEqual({ id: 'durov', code: 'durov' })
    expect(entityIds('weibo', '100808123456', 'collection')).toEqual({
      id: '100808123456',
      code: '100808123456',
    })
  })

  test('B 站合集 ml 前缀拆成数字 ID 与公开代号', () => {
    expect(entityIds('bilibili', 'ml789', 'collection')).toEqual({ id: '789', code: 'ml789' })
    expect(entityIds('bilibili', 'ml789', 'user')).toEqual({ id: 'ml789', code: 'ml789' })
  })

  test('空值返回空串', () => {
    expect(entityIds('bilibili', '', 'collection')).toEqual({ id: '', code: '' })
  })
})
