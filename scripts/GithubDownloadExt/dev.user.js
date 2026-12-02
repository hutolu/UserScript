// ==UserScript==
// @namespace    hutolu/userscript/GithubDownloadExt
// @name         Github Download Extension
// @name:zh-CN   Github 下载扩展
// @version      0.0.5.0
// @buildTime    2026-12-02 13:04:38
// @author       hutolu
// @authorEmail  contact@hutianliang.cn
// @authorURL    https://hutianliang.cn
// @copyright    Copyright (C) 2026 hutolu <contact@hutianliang.cn>
// @description  Add mirrors and latency tests to GitHub downloads
// @description:zh-CN  为 GitHub 文件下载提供加速源与延迟测试
// @match        *://github.com/*
// @noframes
// @icon         https://github.com/hutolu/UserScript/raw/main/scripts/GithubDownloadExt/icon.svg
// @license      AGPL-3.0-only
// @licenseURL   https://choosealicense.com/zh/licenses/agpl-3.0/
// @run-at       document-end
// @connect      *
// @inject-into  content
// @resource     htl-css https://github.com/hutolu/UserScript/raw/dist/core/core.min.css
// @require      https://github.com/hutolu/UserScript/raw/dist/core/core.min.js
// @grant        GM.xmlHttpRequest
// @grant        GM_getResourceText
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_info
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @grant        GM_download
// @supportURL   https://github.com/hutolu/UserScript/issues
// @homepageURL  https://github.com/hutolu/UserScript/blob/dist/scripts/GithubDownloadExt/README.md
// @downloadURL  https://github.com/hutolu/UserScript/raw/dist/scripts/GithubDownloadExt/dev.user.js
// @updateURL    https://github.com/hutolu/UserScript/raw/dist/scripts/GithubDownloadExt/dev.user.js
// ==/UserScript==

/**
 * GithubDownloadExt v0.0.5.0 - 2026/12/02 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://github.com/hutolu/UserScript
 */

(function(_hutolu_core, vue, vuetify_components) {
	"use strict";
	var PACKAGE = {
		"slug": "GithubDownloadExt",
		"version": "0.0.5",
		"description": "为 GitHub 文件下载提供加速源与延迟测试",
		"sources": [
			{
				"title": "DownGit",
				"host": "tool.mkblog.cn",
				"url": "https://tool.mkblog.cn/downgit/#/home?url=<file.page>",
				"disabled": false,
				"mode": "redirect",
				"type": ["file", "dir"]
			},
			{
				"title": "gh.h233.eu.org",
				"host": "gh.h233.eu.org",
				"url": "https://gh.h233.eu.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.ddlc.top",
				"host": "gh.ddlc.top",
				"url": "https://gh.ddlc.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh-proxy.org",
				"host": "gh-proxy.org",
				"url": "https://gh-proxy.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "cdn.gh-proxy.org",
				"host": "cdn.gh-proxy.org",
				"url": "https://cdn.gh-proxy.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "edgeone.gh-proxy.org",
				"host": "edgeone.gh-proxy.org",
				"url": "https://edgeone.gh-proxy.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "cors.isteed.cc",
				"host": "cors.isteed.cc",
				"url": "https://cors.isteed.cc/github.com/<file.path>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.it",
				"host": "ghproxy.it",
				"url": "https://ghproxy.it/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.boki.moe",
				"host": "github.boki.moe",
				"url": "https://github.boki.moe/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.jasonzeng.dev",
				"host": "gh.jasonzeng.dev",
				"url": "https://gh.jasonzeng.dev/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.monlor.com",
				"host": "gh.monlor.com",
				"url": "https://gh.monlor.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.geekery.cn",
				"host": "github.geekery.cn",
				"url": "https://github.geekery.cn/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.ednovas.xyz",
				"host": "github.ednovas.xyz",
				"url": "https://github.ednovas.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghfile.geekertao.top",
				"host": "ghfile.geekertao.top",
				"url": "https://ghfile.geekertao.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghp.keleyaa.com",
				"host": "ghp.keleyaa.com",
				"url": "https://ghp.keleyaa.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.chjina.com",
				"host": "gh.chjina.com",
				"url": "https://gh.chjina.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghpxy.hwinzniej.top",
				"host": "ghpxy.hwinzniej.top",
				"url": "https://ghpxy.hwinzniej.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "cdn.crashmc.com",
				"host": "cdn.crashmc.com",
				"url": "https://cdn.crashmc.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "git.yylx.win",
				"host": "git.yylx.win",
				"url": "https://git.yylx.win/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gitproxy.mrhjx.cn",
				"host": "gitproxy.mrhjx.cn",
				"url": "https://gitproxy.mrhjx.cn/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.cxkpro.top",
				"host": "ghproxy.cxkpro.top",
				"url": "https://ghproxy.cxkpro.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.xxooo.cf",
				"host": "gh.xxooo.cf",
				"url": "https://gh.xxooo.cf/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "xget.xi-xu.me",
				"host": "xget.xi-xu.me",
				"url": "https://xget.xi-xu.me/gh/<file.path>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.zwy.one",
				"host": "gh.zwy.one",
				"url": "https://gh.zwy.one/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.monkeyray.net",
				"host": "ghproxy.monkeyray.net",
				"url": "https://ghproxy.monkeyray.net/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.net",
				"host": "ghproxy.net",
				"url": "https://ghproxy.net/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "777.z321.cc.cd",
				"host": "777.z321.cc.cd",
				"url": "https://777.z321.cc.cd/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "cdn.akaere.online",
				"host": "cdn.akaere.online",
				"url": "https://cdn.akaere.online/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "cdn.gh-proxy.com",
				"host": "cdn.gh-proxy.com",
				"url": "https://cdn.gh-proxy.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "cfgh.ikgy.top",
				"host": "cfgh.ikgy.top",
				"url": "https://cfgh.ikgy.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "down.mxw.xx.kg",
				"host": "down.mxw.xx.kg",
				"url": "https://down.mxw.xx.kg/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "eogh.719831.xyz",
				"host": "eogh.719831.xyz",
				"url": "https://eogh.719831.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "fastgit.cc",
				"host": "fastgit.cc",
				"url": "https://fastgit.cc/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "free.cn.eu.org",
				"host": "free.cn.eu.org",
				"url": "https://free.cn.eu.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "g.blfrp.cn",
				"host": "g.blfrp.cn",
				"url": "https://g.blfrp.cn/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "g.z321.cc.cd",
				"host": "g.z321.cc.cd",
				"url": "https://g.z321.cc.cd/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "getgit.love8yun.eu.org",
				"host": "getgit.love8yun.eu.org",
				"url": "https://getgit.love8yun.eu.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gg.z321.cc.cd",
				"host": "gg.z321.cc.cd",
				"url": "https://gg.z321.cc.cd/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ggg.clwap.dpdns.org",
				"host": "ggg.clwap.dpdns.org",
				"url": "https://ggg.clwap.dpdns.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh-proxy.com",
				"host": "gh-proxy.com",
				"url": "https://gh-proxy.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh-proxy.net",
				"host": "gh-proxy.net",
				"url": "https://gh-proxy.net/?<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.07150721.xyz",
				"host": "gh.07150721.xyz",
				"url": "https://gh.07150721.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.198962.xyz",
				"host": "gh.198962.xyz",
				"url": "https://gh.198962.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.39.al",
				"host": "gh.39.al",
				"url": "https://gh.39.al/github.com/<file.path>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.996986.xyz",
				"host": "gh.996986.xyz",
				"url": "https://gh.996986.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.acmsz.top",
				"host": "gh.acmsz.top",
				"url": "https://gh.acmsz.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.beimengvv.xyz",
				"host": "gh.beimengvv.xyz",
				"url": "https://gh.beimengvv.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.catmak.name",
				"host": "gh.catmak.name",
				"url": "https://gh.catmak.name/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.dpik.top",
				"host": "gh.dpik.top",
				"url": "https://gh.dpik.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.inkchills.cn",
				"host": "gh.inkchills.cn",
				"url": "https://gh.inkchills.cn/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.jjj.gv.uy",
				"host": "gh.jjj.gv.uy",
				"url": "https://gh.jjj.gv.uy/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.meali.top",
				"host": "gh.meali.top",
				"url": "https://gh.meali.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.my-website.ccwu.cc",
				"host": "gh.my-website.ccwu.cc",
				"url": "https://gh.my-website.ccwu.cc/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.padao.fun",
				"host": "gh.padao.fun",
				"url": "https://gh.padao.fun/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.qfmc0721.cc.cd",
				"host": "gh.qfmc0721.cc.cd",
				"url": "https://gh.qfmc0721.cc.cd/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.shiina-rimo.cafe",
				"host": "gh.shiina-rimo.cafe",
				"url": "https://gh.shiina-rimo.cafe/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gh.sixyin.com",
				"host": "gh.sixyin.com",
				"url": "https://gh.sixyin.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghfast.top",
				"host": "ghfast.top",
				"url": "https://ghfast.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghgo.de5.net",
				"host": "ghgo.de5.net",
				"url": "https://ghgo.de5.net/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghm.078465.xyz",
				"host": "ghm.078465.xyz",
				"url": "https://ghm.078465.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.053000.xyz",
				"host": "ghproxy.053000.xyz",
				"url": "https://ghproxy.053000.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.felicity.land",
				"host": "ghproxy.felicity.land",
				"url": "https://ghproxy.felicity.land/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.icu",
				"host": "ghproxy.icu",
				"url": "https://ghproxy.icu/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.imciel.com",
				"host": "ghproxy.imciel.com",
				"url": "https://ghproxy.imciel.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.mirror.skybyte.me",
				"host": "ghproxy.mirror.skybyte.me",
				"url": "https://ghproxy.mirror.skybyte.me/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.sakuramoe.dev",
				"host": "ghproxy.sakuramoe.dev",
				"url": "https://ghproxy.sakuramoe.dev/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "ghproxy.xzhouqd.com",
				"host": "ghproxy.xzhouqd.com",
				"url": "https://ghproxy.xzhouqd.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "git.669966.xyz",
				"host": "git.669966.xyz",
				"url": "https://git.669966.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "git.820828.xyz",
				"host": "git.820828.xyz",
				"url": "https://git.820828.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "git.951959483.xyz",
				"host": "git.951959483.xyz",
				"url": "https://git.951959483.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "git.tangbai.cc",
				"host": "git.tangbai.cc",
				"url": "https://git.tangbai.cc/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github-proxy.lixxing.top",
				"host": "github-proxy.lixxing.top",
				"url": "https://github-proxy.lixxing.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.1ms.xx.kg",
				"host": "github.1ms.xx.kg",
				"url": "https://github.1ms.xx.kg/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.788787.xyz",
				"host": "github.788787.xyz",
				"url": "https://github.788787.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.880824.xyz",
				"host": "github.880824.xyz",
				"url": "https://github.880824.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.boringhex.top",
				"host": "github.boringhex.top",
				"url": "https://github.boringhex.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.chenc.dev",
				"host": "github.chenc.dev",
				"url": "https://github.chenc.dev/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.cnxiaobai.com",
				"host": "github.cnxiaobai.com",
				"url": "https://github.cnxiaobai.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.crdz.eu.org",
				"host": "github.crdz.eu.org",
				"url": "https://github.crdz.eu.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.ihnic.com",
				"host": "github.ihnic.com",
				"url": "https://github.ihnic.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.ikgy.top",
				"host": "github.ikgy.top",
				"url": "https://github.ikgy.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.lsdfxdk.nyc.mn",
				"host": "github.lsdfxdk.nyc.mn",
				"url": "https://github.lsdfxdk.nyc.mn/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.mlmle.cn",
				"host": "github.mlmle.cn",
				"url": "https://github.mlmle.cn/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.tbap.top",
				"host": "github.tbap.top",
				"url": "https://github.tbap.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.tianrld.top",
				"host": "github.tianrld.top",
				"url": "https://github.tianrld.top/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.tmby.shop",
				"host": "github.tmby.shop",
				"url": "https://github.tmby.shop/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.xxlab.tech",
				"host": "github.xxlab.tech",
				"url": "https://github.xxlab.tech/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "github.zzrbk.xyz",
				"host": "github.zzrbk.xyz",
				"url": "https://github.zzrbk.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "githubproxy.gohj99.site",
				"host": "githubproxy.gohj99.site",
				"url": "https://githubproxy.gohj99.site/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gitproxy.127731.xyz",
				"host": "gitproxy.127731.xyz",
				"url": "https://gitproxy.127731.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gitproxy.click",
				"host": "gitproxy.click",
				"url": "https://gitproxy.click/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "gp.871201.xyz",
				"host": "gp.871201.xyz",
				"url": "https://gp.871201.xyz/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "hub.ddayh.com",
				"host": "hub.ddayh.com",
				"url": "https://hub.ddayh.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "jiashu.1win.eu.org",
				"host": "jiashu.1win.eu.org",
				"url": "https://jiashu.1win.eu.org/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "kenyu.ggff.net",
				"host": "kenyu.ggff.net",
				"url": "https://kenyu.ggff.net/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "proxy.baguoyuyan.com",
				"host": "proxy.baguoyuyan.com",
				"url": "https://proxy.baguoyuyan.com/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "proxy.yaoyaoling.net",
				"host": "proxy.yaoyaoling.net",
				"url": "https://proxy.yaoyaoling.net/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "slink.ltd",
				"host": "slink.ltd",
				"url": "https://slink.ltd/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "tvv.tw",
				"host": "tvv.tw",
				"url": "https://tvv.tw/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "www.5555.cab",
				"host": "www.5555.cab",
				"url": "https://www.5555.cab/?<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			},
			{
				"title": "xsadwsd.kdns.fr",
				"host": "xsadwsd.kdns.fr",
				"url": "https://xsadwsd.kdns.fr/<file.url>",
				"disabled": false,
				"type": [
					"release",
					"file",
					"dir",
					"repo"
				]
			}
		],
		"settings": {
			"downloadPlans": {
				"release": ["tab", "gm"],
				"file": ["gm", "tab"],
				"dir": ["gm"],
				"repo": ["tab", "gm"]
			},
			"probes": {
				"release": "https://github.com/PowerShell/PowerShell/releases/download/v7.7.0/hashes.sha256",
				"file": "https://github.com/microsoft/PowerToys/blob/main/global.json",
				"repo": "https://github.com/acmesh-official/acme.sh"
			}
		},
		"identity": {
			"author": "hutolu",
			"authorEmail": "contact@hutianliang.cn",
			"authorURL": "https://hutianliang.cn",
			"copyright": "Copyright (C) 2026 hutolu <contact@hutianliang.cn>",
			"license": "AGPL-3.0-only",
			"licenseURL": "https://choosealicense.com/zh/licenses/agpl-3.0/"
		},
		"links": [{
			"label": "QQ 交流群",
			"href": "https://qm.qq.com/q/C7AJWneIbC",
			"icon": "https://file.hovthen.com/icon/app/qq.svg"
		}]
	};
	var SCRIPT_ID = PACKAGE.slug;
	var CONFIG_URL = "https://file.hovthen.com/config/cn.hutianliang.userscript/scripts/" + SCRIPT_ID + ".json";
	var scriptConfig = (0, _hutolu_core.createFileConfig)({
		url: CONFIG_URL,
		cacheKey: "hutolu-" + SCRIPT_ID + "-script-config-v1"
	});
	var bundle = (0, vue.reactive)({
		enabled: true,
		sources: PACKAGE.sources
	});
	function normalizeSources(raw) {
		if (!Array.isArray(raw)) return [];
		return raw.map((entry) => {
			if (!entry || typeof entry !== "object") return null;
			const item = entry;
			const title = typeof item.title === "string" ? item.title.trim() : "";
			const url = typeof item.url === "string" ? item.url.trim() : "";
			if (!title || !url) return null;
			const host = typeof item.host === "string" ? item.host.trim() : "";
			const type = Array.isArray(item.type) ? item.type.filter((tag) => typeof tag === "string" && !!tag) : [];
			return {
				title,
				host: host || "custom",
				url,
				disabled: item.disabled === true,
				type,
				mode: item.mode === "redirect" ? "redirect" : void 0
			};
		}).filter((item) => item !== null);
	}
	function apply(payload) {
		bundle.enabled = (0, _hutolu_core.isScriptEnabled)(payload?.data);
		const list = normalizeSources(payload?.data?.sources);
		if (!list.length) return false;
		bundle.sources = list;
		return true;
	}
	apply(scriptConfig.get());
	scriptConfig.load(false).then(apply);
	var scriptConfigState = (0, vue.reactive)({ busy: false });
	async function pullScriptConfig() {
		const before = scriptConfig.get()?.version || 0;
		if (scriptConfigState.busy) return {
			state: "skipped",
			version: before
		};
		scriptConfigState.busy = true;
		const payload = await scriptConfig.load(true);
		scriptConfigState.busy = false;
		if (payload.failed) return {
			state: "failed",
			version: before
		};
		apply(payload);
		return {
			state: payload.changed ? "updated" : "same",
			version: payload.version
		};
	}
	var METADATA = /\.(?:sha1|sha256|sha512|md5|sig|asc|pem|cert|txt|json|ya?ml|toml|pdb|nupkg|snupkg|symbols|blockmap)$/i;
	var INSTALLER = /\.(?:msi|msix|msixbundle|appx|appxbundle|exe|dmg|pkg|deb|rpm|apk|apks|appimage)$/i;
	var ARCHIVE = /\.(?:zip|7z|tar\.gz|tgz|tar\.xz|tar\.bz2|tar)$/i;
	var OS_KEYS = [
		"windows",
		"macos",
		"linux",
		"android",
		"ios"
	];
	var ARCH_KEYS = [
		"x64",
		"arm64",
		"x86",
		"armv7",
		"universal"
	];
	var FORMAT_OS = [
		[/\.(?:msi|msix|msixbundle|appx|appxbundle|exe)$/i, "windows"],
		[/\.(?:dmg|pkg)$/i, "macos"],
		[/\.(?:deb|rpm|appimage)$/i, "linux"],
		[/\.(?:apk|apks)$/i, "android"]
	];
	var patterns = _hutolu_core.platform.patterns;
	function hit(group, key, value) {
		const pattern = patterns[group]?.[key];
		return pattern instanceof RegExp ? pattern.test(value) : false;
	}
	function formatOsOf(name) {
		for (const [pattern, key] of FORMAT_OS) if (pattern.test(name)) return key;
		return "";
	}
	function isBinaryAsset(name) {
		const value = String(name || "");
		return !!value && !METADATA.test(value);
	}
	function platformLabel(profile) {
		const parts = [profile.os && profile.os !== "unknown" ? _hutolu_core.platform.labelOf("os", profile.os) : "", profile.arch && profile.arch !== "unknown" ? _hutolu_core.platform.labelOf("arch", profile.arch) : ""].filter(Boolean);
		return parts.length ? parts.join(" · ") : "";
	}
	function scoreAsset(name, profile) {
		if (!isBinaryAsset(name)) return -1;
		const osKey = profile.os || "unknown";
		const archKey = profile.arch || "unknown";
		const explicitOs = osKey !== "unknown" && OS_KEYS.some((key) => hit("os", key, name));
		const formatOs = osKey !== "unknown" && !explicitOs ? formatOsOf(name) : "";
		const osHit = explicitOs && hit("os", osKey, name) || !!formatOs && formatOs === osKey;
		const archHit = archKey !== "unknown" && hit("arch", archKey, name);
		const universal = hit("arch", "universal", name);
		const otherOs = explicitOs ? OS_KEYS.some((key) => key !== osKey && hit("os", key, name)) : !!formatOs && formatOs !== osKey;
		const otherArch = ARCH_KEYS.some((key) => key !== archKey && key !== "universal" && hit("arch", key, name));
		let score;
		if (otherOs) score = 0;
		else if (osHit && archHit) score = 100;
		else if (osHit && universal) score = 80;
		else if (osHit && otherArch) score = 20;
		else if (osHit) score = 50;
		else if (archHit) score = 50;
		else if (otherArch) score = 30;
		else score = 40;
		if (score > 0) {
			if (INSTALLER.test(name)) score += 6;
			else if (ARCHIVE.test(name)) score += 2;
		}
		return score;
	}
	function rankAssets(assets, profile) {
		return [...assets || []].sort((left, right) => {
			const diff = scoreAsset(right.name, profile) - scoreAsset(left.name, profile);
			if (diff) return diff;
			if (left.name.length !== right.name.length) return left.name.length - right.name.length;
			return left.name.localeCompare(right.name, "zh-CN");
		});
	}
	var SUITABLE = 50;
	function recommendedAsset(assets, profile) {
		const first = rankAssets(assets, profile)[0];
		return first && scoreAsset(first.name, profile) >= SUITABLE ? first : null;
	}
	function compatibleAssets(assets, profile) {
		const recommended = recommendedAsset(assets, profile);
		return rankAssets(assets, profile).filter((asset) => scoreAsset(asset.name, profile) >= SUITABLE && asset.name !== recommended?.name).slice(0, 8);
	}
	var CANONICAL_ORIGIN = "https://github.com";
	var VARIABLE = /<(file|repo|release)\.([a-z0-9]+)>/gi;
	var HAS_VARIABLE = /<(?:file|repo|release)\.[a-z0-9]+>/i;
	var PAGE_KINDS = new Set([
		"blob",
		"blame",
		"raw",
		"tree",
		"archive",
		"commit",
		"releases",
		"tags"
	]);
	var URL_SAFE_FILE_FIELDS = new Set([
		"url",
		"urlenc",
		"host",
		"name",
		"page"
	]);
	function blankVars() {
		return {
			repo: {
				name: "",
				owner: "",
				page: "",
				branch: "",
				branchDefault: "",
				ref: ""
			},
			release: {
				tag: "",
				name: "",
				page: ""
			},
			file: {
				name: "",
				dir: "",
				size: "",
				sha256: "",
				url: "",
				urlEnc: "",
				host: "",
				path: "",
				page: ""
			}
		};
	}
	function toRepoPath(value) {
		let path = String(value || "").trim();
		if (/^https?:\/\//i.test(path)) try {
			path = new URL(path).pathname;
		} catch {}
		const inner = /^https?:?\/+(.+)$/i.exec(path);
		if (inner) path = inner[1];
		return path.replace(/^\/+/, "").replace(/^github\.com\//i, "");
	}
	function absoluteUrl(value, path) {
		const raw = String(value || "").trim();
		if (/^https?:\/\//i.test(raw)) return raw;
		if (raw) try {
			return new URL(raw, CANONICAL_ORIGIN).href;
		} catch {}
		return path ? CANONICAL_ORIGIN + "/" + path : "";
	}
	function buildVars(data) {
		const vars = blankVars();
		const owner = data.owner || "";
		const repo = data.repo || "";
		const path = toRepoPath(data.path || "");
		const filename = data.filename || "";
		const url = absoluteUrl(data.url || "", path);
		const ref = data.ref || "";
		vars.repo.name = repo;
		vars.repo.owner = owner;
		vars.repo.page = owner && repo ? CANONICAL_ORIGIN + "/" + owner + "/" + repo : "";
		vars.repo.branch = data.branch || "";
		vars.repo.branchDefault = data.branch || ref || "HEAD";
		vars.repo.ref = ref;
		vars.release.tag = data.tag || "";
		vars.release.name = data.tag || "";
		vars.release.page = owner && repo && data.tag ? CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/releases/tag/" + encodeURIComponent(data.tag) : "";
		vars.file.name = filename;
		vars.file.dir = data.dirPath ? toRepoPath(data.dirPath) : (0, _hutolu_core.dirOf)(path);
		vars.file.size = "";
		vars.file.sha256 = "";
		vars.file.url = url;
		vars.file.urlEnc = url ? encodeURIComponent(url) : "";
		vars.file.host = url ? (0, _hutolu_core.hostOf)(url) : "";
		vars.file.path = path;
		vars.file.page = data.pageUrl || "";
		return vars;
	}
	function buildUrl(template, target) {
		const text = String(template || "");
		if (!target) return text;
		if (!HAS_VARIABLE.test(text)) {
			if (target.requiresUrlTemplate) return "";
			const base = text.replace(/\/+$/, "");
			const path = toRepoPath(target.path || "");
			return path ? base + "/" + path : base;
		}
		if (target.requiresUrlTemplate) {
			VARIABLE.lastIndex = 0;
			const tokens = text.match(VARIABLE) || [];
			for (const token of tokens) {
				const [group, field] = token.replace(/[<>]/g, "").toLowerCase().split(".");
				if (group !== "file" || !URL_SAFE_FILE_FIELDS.has(field)) return "";
			}
		}
		VARIABLE.lastIndex = 0;
		let out = text.replace(VARIABLE, (_token, group, key) => {
			return target.vars[group.toLowerCase()]?.[key] || "";
		});
		out = out.replace(/^https?:\/\/github\.com\/(?=https?:\/\/)/i, "");
		out = out.replace(/^https?:\/\/github\.com\/https?:?\/+/i, "https://");
		return out;
	}
	function templateVars(template) {
		return String(template || "").match(/<(file|repo|release)\.([a-z0-9]+)>/gi) || [];
	}
	function sourceUsable(template, target) {
		if (!target) return true;
		const hasPath = !target.requiresUrlTemplate && !!target.path;
		const hasUrl = !!target.url || hasPath;
		const hasRepo = !!target.owner && !!target.repo;
		const hasTag = !!target.tag;
		for (const token of templateVars(template)) {
			const [group, field] = token.replace(/[<>]/g, "").toLowerCase().split(".");
			if (group === "file") {
				if (field === "url" || field === "urlenc" || field === "host" || field === "page") {
					if (!hasUrl) return false;
				} else if (field === "name") {
					if (!target.filename) return false;
				} else if (!hasPath) return false;
			} else if (group === "repo") {
				if (!hasRepo) return false;
			} else if (group === "release") {
				if (field === "page") {
					if (!hasRepo || !hasTag) return false;
				} else if (!hasTag) return false;
			}
		}
		return true;
	}
	function makeTarget(type, owner, repo, fields) {
		const target = {
			type,
			owner,
			repo,
			path: fields.path || "",
			filename: fields.filename || "",
			url: fields.url || "",
			pageUrl: fields.pageUrl || "",
			tag: fields.tag || "",
			branch: fields.branch || "",
			ref: fields.ref || "",
			dirPath: fields.dirPath || "",
			vars: blankVars(),
			requiresUrlTemplate: fields.requiresUrlTemplate
		};
		target.vars = buildVars(target);
		return target;
	}
	function releaseAssetTarget(owner, repo, tag, asset) {
		return makeTarget("release", owner, repo, {
			tag,
			ref: tag,
			filename: asset.name,
			path: "/" + [
				owner,
				repo,
				"releases",
				"download",
				encodeURIComponent(tag),
				encodeURIComponent(asset.name)
			].join("/"),
			url: asset.url,
			pageUrl: releasePageUrl$1(owner, repo, tag)
		});
	}
	function releasePageUrl$1(owner, repo, tag) {
		return CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/releases/tag/" + encodeURIComponent(tag);
	}
	function releaseTagTarget(owner, repo, tag) {
		const encodedTag = tag.split("/").map(encodeURIComponent).join("/");
		return makeTarget("release", owner, repo, {
			tag,
			ref: tag,
			path: "/" + owner + "/" + repo + "/archive/refs/tags/" + encodedTag + ".zip",
			filename: repo + "-" + tag + ".zip",
			url: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/archive/refs/tags/" + encodedTag + ".zip",
			pageUrl: releasePageUrl$1(owner, repo, tag)
		});
	}
	function rawFileTarget(owner, repo, ref, filePath, rawPath, pageUrl) {
		return makeTarget("file", owner, repo, {
			ref,
			path: rawPath,
			dirPath: (0, _hutolu_core.dirOf)(filePath),
			filename: filePath.split("/").pop() || "",
			url: CANONICAL_ORIGIN + rawPath,
			pageUrl
		});
	}
	function contentPath(target) {
		if (!target) return "";
		if (target.type === "file" && target.owner && target.repo) {
			const prefix = "/" + target.owner + "/" + target.repo + "/raw/" + (target.ref || "") + "/";
			const path = String(target.path || "");
			if (path.startsWith(prefix)) return (0, _hutolu_core.safeDecode)(path.slice(prefix.length));
		}
		if (target.type === "repo") return String(target.dirPath || "");
		return "";
	}
	function archiveRef(segments) {
		const parts = segments.filter(Boolean);
		return (parts[0] === "refs" && (parts[1] === "heads" || parts[1] === "tags") ? parts.slice(2) : parts).join("/").replace(/\.(zip|tar\.gz|tgz)$/i, "") || "HEAD";
	}
	function parseTarget(href, base = typeof location !== "undefined" ? location.origin : CANONICAL_ORIGIN) {
		if (!href) return null;
		let url;
		try {
			url = new URL(href, base);
		} catch {
			return null;
		}
		if (!/^https?:$/i.test(url.protocol)) return null;
		if (/^\/+https?:?\/+(?:www\.)?github\.com\//i.test(url.pathname)) {
			const inner = parseTarget(url.pathname.replace(/^\/+https?:?\/+/, "https://") + url.search + url.hash, base);
			if (inner) return inner;
		}
		const host = url.hostname.toLowerCase();
		const seg = url.pathname.split("/").filter(Boolean).map(_hutolu_core.safeDecode);
		const encodedSeg = url.pathname.split("/").filter(Boolean);
		if (host === "codeload.github.com") {
			const owner = seg[0] || "";
			const repo = seg[1] || "";
			const format = seg[2] || "";
			if (!owner || !repo || !/^(zip|tar\.gz|tgz)$/i.test(format)) return null;
			const ref = archiveRef(seg.slice(3));
			const ext = format === "zip" ? ".zip" : ".tar.gz";
			return makeTarget("repo", owner, repo, {
				ref,
				path: "/" + owner + "/" + repo + "/archive/" + ref.split("/").map(encodeURIComponent).join("/") + ext,
				filename: repo + "-" + ref + ext,
				url: url.href,
				pageUrl: CANONICAL_ORIGIN + "/" + owner + "/" + repo
			});
		}
		if (host === "github.com" || host === "www.github.com") {
			const owner = seg[0] || "";
			const repo = seg[1] || "";
			if (!owner || !repo) return null;
			if (owner === "raw" && seg[2] && seg[3]) {
				if (encodedSeg.length > 4) {
					const filePath = seg.slice(4).join("/");
					const rawPath = "/" + [
						encodedSeg[1],
						encodedSeg[2],
						"raw",
						...encodedSeg.slice(3)
					].join("/");
					return rawFileTarget(seg[1] || "", seg[2] || "", seg[3] || "", filePath, rawPath, url.href);
				}
				if (!PAGE_KINDS.has(seg[2])) return makeTarget("repo", seg[1], seg[2], {
					ref: "HEAD",
					path: "/" + seg[1] + "/" + seg[2] + "/archive/HEAD.zip",
					filename: seg[2] + ".zip",
					url: CANONICAL_ORIGIN + "/" + seg[1] + "/" + seg[2] + "/archive/HEAD.zip",
					pageUrl: CANONICAL_ORIGIN + "/" + seg[1] + "/" + seg[2]
				});
			}
			const kind = seg[2] || "";
			const rest = seg.slice(3);
			if (kind === "releases" && rest[0] === "download" && rest[1]) {
				const tag = rest[1];
				if (rest.length === 2) return releaseTagTarget(owner, repo, tag);
				return makeTarget("release", owner, repo, {
					tag,
					filename: rest.slice(2).join("/"),
					path: url.pathname,
					url: url.href,
					pageUrl: releasePageUrl$1(owner, repo, tag)
				});
			}
			if (kind === "releases" && rest[0] === "latest" && rest[1] === "download" && rest[2]) return makeTarget("release", owner, repo, {
				tag: "",
				filename: rest.slice(2).join("/"),
				path: url.pathname,
				url: url.href,
				pageUrl: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/releases/latest"
			});
			if (kind === "releases" && rest[0] === "tag" && rest[1]) return releaseTagTarget(owner, repo, rest.slice(1).join("/"));
			if (kind === "releases" && rest[0] === "latest") return makeTarget("release", owner, repo, {
				path: "/" + owner + "/" + repo + "/archive/HEAD.zip",
				filename: repo + ".zip",
				url: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/archive/HEAD.zip",
				pageUrl: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/releases/latest"
			});
			if (kind === "releases") return makeTarget("release", owner, repo, {
				path: "/" + owner + "/" + repo + "/archive/HEAD.zip",
				filename: repo + ".zip",
				url: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/archive/HEAD.zip",
				pageUrl: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/releases"
			});
			if ((kind === "blob" || kind === "blame" || kind === "raw") && rest[0] && rest.length > 1) {
				const ref = rest[0];
				return rawFileTarget(owner, repo, ref, rest.slice(1).join("/"), "/" + [
					encodedSeg[0],
					encodedSeg[1],
					"raw",
					...encodedSeg.slice(3)
				].join("/"), url.href);
			}
			if (kind === "tree" && rest[0]) {
				const ref = rest[0];
				const dirPath = rest.slice(1).join("/");
				const encodedRef = ref.split("/").map(encodeURIComponent).join("/");
				const dirName = dirPath.split("/").pop() || "";
				return makeTarget("repo", owner, repo, {
					ref,
					path: "/" + owner + "/" + repo + "/archive/" + encodedRef + ".zip",
					dirPath,
					filename: dirName || repo + "-" + ref + ".zip",
					url: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/archive/" + encodedRef + ".zip",
					pageUrl: url.href
				});
			}
			if (kind === "archive") {
				const ref = archiveRef(rest);
				return makeTarget("repo", owner, repo, {
					ref,
					path: url.pathname,
					filename: repo + "-" + ref + ".zip",
					url: url.href,
					pageUrl: CANONICAL_ORIGIN + "/" + owner + "/" + repo
				});
			}
			if (kind === "commit" && rest[0]) {
				const sha = rest[0];
				return makeTarget("repo", owner, repo, {
					ref: sha,
					path: "/" + owner + "/" + repo + "/archive/" + sha + ".zip",
					filename: repo + "-" + sha + ".zip",
					url: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/archive/" + sha + ".zip",
					pageUrl: url.href
				});
			}
			return makeTarget("repo", owner, repo, {
				ref: "HEAD",
				path: "/" + owner + "/" + repo + "/archive/HEAD.zip",
				filename: repo + ".zip",
				url: CANONICAL_ORIGIN + "/" + owner + "/" + repo + "/archive/HEAD.zip",
				pageUrl: url.href
			});
		}
		if (host === "gist.githubusercontent.com") return makeTarget("file", "", "", {
			path: url.pathname,
			filename: url.pathname.split("/").pop() || "",
			url: url.href,
			pageUrl: url.href,
			requiresUrlTemplate: true
		});
		if (host === "raw.githubusercontent.com") {
			const owner = seg[0] || "";
			const repo = seg[1] || "";
			const ref = seg[2] || "";
			const filePath = seg.slice(3).join("/");
			return makeTarget("file", owner, repo, {
				ref,
				path: "/" + [
					encodedSeg[0],
					encodedSeg[1],
					"raw",
					...encodedSeg.slice(2)
				].join("/"),
				dirPath: (0, _hutolu_core.dirOf)(filePath),
				filename: filePath.split("/").pop() || "",
				url: url.href,
				pageUrl: url.href
			});
		}
		if (/^(objects|release-assets)\.githubusercontent\.com$/.test(host)) return makeTarget("file", "", "", {
			path: url.pathname,
			filename: url.pathname.split("/").pop() || "",
			url: url.href,
			pageUrl: url.href,
			requiresUrlTemplate: true
		});
		return null;
	}
	function targetLabel(target) {
		if (!target) return "未识别到内容";
		if (target.filename) return target.filename;
		if (target.owner && target.repo) return target.owner + "/" + target.repo;
		return "未识别到内容";
	}
	var CACHE_MS$3 = 6e5;
	var CACHE_LIMIT$3 = 32;
	var SHA_RE = /^[0-9a-f]{40}$/i;
	var cache$2 = new Map();
	var inFlight$2 = new Map();
	function encodeSegments(value) {
		return String(value || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
	}
	function commitsPageUrl(target) {
		const base = CANONICAL_ORIGIN + "/" + target.owner + "/" + target.repo + "/commits/" + encodeSegments(target.ref || "HEAD");
		const path = contentPath(target);
		return path ? base + "/" + encodeSegments(path) : base;
	}
	function commitsApiUrl(target) {
		const params = new URLSearchParams({
			per_page: "1",
			sha: target.ref || "HEAD"
		});
		const path = contentPath(target);
		if (path) params.set("path", path);
		return "https://api.github.com/repos/" + target.owner + "/" + target.repo + "/commits?" + params.toString();
	}
	function firstLine(text) {
		return String(text || "").split("\n")[0].trim();
	}
	function commitUrl(item, sha) {
		return String(item.html_url || "") || "https://github.com/commit/" + sha;
	}
	function commitFromItem(item) {
		const rawSha = typeof item.oid === "string" ? item.oid : typeof item.sha === "string" ? item.sha : "";
		if (!SHA_RE.test(rawSha)) return null;
		const commit = item.commit || null;
		const rawAuthor = item.author || null;
		const account = rawAuthor?.user || null;
		const commitAuthor = commit?.author || null;
		return {
			sha: rawSha,
			message: firstLine(item.messageHeadline || item.message || commit?.message),
			author: firstLine(rawAuthor?.login || account?.login || rawAuthor?.name || commitAuthor?.name),
			date: String(item.committedDate || item.commitDate || commitAuthor?.date || ""),
			url: commitUrl(item, rawSha)
		};
	}
	function collectCommitItems(node, out, depth = 0) {
		if (depth > 12 || !node || typeof node !== "object") return;
		if (Array.isArray(node)) {
			for (const item of node) collectCommitItems(item, out, depth + 1);
			return;
		}
		const obj = node;
		const rawSha = typeof obj.oid === "string" ? obj.oid : typeof obj.sha === "string" ? obj.sha : "";
		if (SHA_RE.test(rawSha)) out.push(obj);
		for (const value of Object.values(obj)) collectCommitItems(value, out, depth + 1);
	}
	function commitsFromHtml(html) {
		if (/<title>\s*Sign in to GitHub/i.test(html)) return null;
		const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)];
		const items = [];
		for (const match of scripts) {
			let data;
			try {
				data = JSON.parse(match[1]);
			} catch {
				continue;
			}
			collectCommitItems(data, items);
		}
		const withMessage = items.filter((item) => firstLine(item.messageHeadline || item.message || item.commit?.message));
		return withMessage.length ? commitFromItem(withMessage[0]) : null;
	}
	function commitFromApi(body) {
		const first = (Array.isArray(body) ? body : []).find((item) => item && typeof item === "object");
		return first ? commitFromItem(first) : null;
	}
	async function commitFromPage(target) {
		try {
			const response = await fetch(commitsPageUrl(target), {
				credentials: "include",
				cache: "no-store",
				signal: AbortSignal.timeout(15e3)
			});
			if (!response.ok) return null;
			return commitsFromHtml(await response.text());
		} catch {
			return null;
		}
	}
	async function loadCommitInfo(target) {
		const key = [
			target.owner,
			target.repo,
			target.ref || "HEAD",
			contentPath(target)
		].join("\0");
		const cached = cache$2.get(key);
		if (cached && Date.now() - cached.at < CACHE_MS$3) return cached.info;
		const pending = inFlight$2.get(key);
		if (pending) return pending;
		const request = (async () => {
			let info = null;
			let apiError = null;
			try {
				const response = await (0, _hutolu_core.gmRequest)({
					method: "GET",
					url: commitsApiUrl(target),
					headers: {
						Accept: "application/vnd.github+json",
						"X-GitHub-Api-Version": "2022-11-28"
					},
					timeout: 15e3
				});
				const status = Number(response.status) || 0;
				if (status < 200 || status >= 300) throw new Error("api.github.com → HTTP " + status);
				let body;
				try {
					body = typeof response.responseText === "string" ? JSON.parse(response.responseText) : response.response;
				} catch {
					throw new Error("提交信息响应不是 JSON");
				}
				info = commitFromApi(body);
			} catch (error) {
				apiError = error instanceof Error ? error : new Error(String(error));
			}
			if (!info) info = await commitFromPage(target);
			if (!info) throw apiError || new Error("未获取到提交信息");
			if (!info.url) info.url = CANONICAL_ORIGIN + "/" + target.owner + "/" + target.repo + "/commit/" + info.sha;
			cache$2.set(key, {
				at: Date.now(),
				info
			});
			if (cache$2.size > CACHE_LIMIT$3) {
				const oldest = [...cache$2.entries()].sort((left, right) => left[1].at - right[1].at)[0];
				if (oldest) cache$2.delete(oldest[0]);
			}
			return info;
		})();
		inFlight$2.set(key, request);
		try {
			return await request;
		} finally {
			inFlight$2.delete(key);
		}
	}
	function failureKind(error) {
		const text = String(error || "");
		if (!text) return "下载失败";
		const status = /^HTTP (\d{3})$/.exec(text.trim());
		if (status) return "HTTP " + status[1];
		if (/大小不符|内容不完整|响应为空|返回的是/.test(text)) return "内容异常";
		if (/timeout|超时/i.test(text)) return "超时";
		if (/abort|已取消|中断/i.test(text)) return "已中断";
		if (/network|fetch|连接|断网/i.test(text)) return "网络异常";
		return "下载失败";
	}
	function payloadError(input) {
		const { actual, expected, name } = input;
		if (!actual || actual < 0) return "响应为空";
		if (expected > 0 && actual !== expected) return "大小不符：应为 " + (0, _hutolu_core.formatSize)(expected) + "，实际 " + (0, _hutolu_core.formatSize)(actual);
		const declared = Number(input.contentLength) || 0;
		if (declared > 0 && declared !== actual) return "内容不完整：声明 " + (0, _hutolu_core.formatSize)(declared) + "，实收 " + (0, _hutolu_core.formatSize)(actual);
		const type = String(input.contentType || "").toLowerCase();
		const ext = (/\.([a-z0-9]+)$/i.exec(String(name || "")) || [])[1]?.toLowerCase() || "";
		const isHtmlFile = ext === "html" || ext === "htm";
		const isJsonFile = ext === "json" || ext === "jsonc" || ext === "map";
		if (!isHtmlFile && /text\/html|application\/xhtml/.test(type)) return "返回的是网页而不是文件";
		if (!isJsonFile && /application\/(ld\+)?json|text\/json/.test(type)) return "返回的是接口数据而不是文件";
		return "";
	}
	function sizeText(loaded, total) {
		return total > 0 ? (0, _hutolu_core.formatSize)(loaded) + " / " + (0, _hutolu_core.formatSize)(total) : (0, _hutolu_core.formatSize)(loaded);
	}
	async function downloadFile(url, filename, plan = _hutolu_core.DEFAULT_DOWNLOAD_PLAN, onProgress) {
		const name = filename || "download";
		const modes = (0, _hutolu_core.normalizeDownloadPlan)(plan);
		if (!(modes[0] === "gm" || modes[0] === "memory")) return await (0, _hutolu_core.downloadByModes)({
			url,
			filename: name
		}, modes);
		let cancelled = false;
		let handle = null;
		(0, _hutolu_core.beginProgress)({
			title: "正在下载 " + name,
			cancelable: true,
			cancelText: "停止下载",
			onCancel: () => {
				cancelled = true;
				try {
					handle?.abort?.();
				} catch {}
			}
		});
		const report = (loaded, total) => {
			if (total > 0) (0, _hutolu_core.updateProgress)(loaded, total, sizeText(loaded, total));
			onProgress?.(loaded, total);
		};
		try {
			return await (0, _hutolu_core.downloadByModes)({
				url,
				filename: name,
				onProgress: report,
				onHandle: (value) => {
					handle = value;
				},
				shouldStop: () => cancelled
			}, modes);
		} catch (error) {
			if (cancelled) return "cancelled";
			throw error;
		} finally {
			(0, _hutolu_core.endProgress)();
		}
	}
	async function downloadVerified(url, filename, expected, onProgress) {
		const name = filename || "download";
		let cancelled = false;
		let handle = null;
		(0, _hutolu_core.beginProgress)({
			title: "正在下载 " + name,
			cancelable: true,
			cancelText: "停止下载",
			onCancel: () => {
				cancelled = true;
				try {
					handle?.abort?.();
				} catch {}
			}
		});
		try {
			const payload = await (0, _hutolu_core.requestBinaryWithHeaders)(url, (loaded, total) => {
				if (total > 0) (0, _hutolu_core.updateProgress)(loaded, total, sizeText(loaded, total));
				onProgress?.(loaded, total);
			}, (value) => {
				handle = value;
			});
			if (cancelled) return "cancelled";
			const invalid = payloadError({
				expected,
				actual: payload.buffer.byteLength,
				name,
				contentType: (0, _hutolu_core.responseHeader)(payload.headers, "content-type"),
				contentLength: Number((0, _hutolu_core.responseHeader)(payload.headers, "content-length")) || 0
			});
			if (invalid) throw new Error(invalid);
			if (!await (0, _hutolu_core.saveBlobByManager)(payload.buffer, name)) (0, _hutolu_core.saveBlob)(payload.buffer, name);
			return "done";
		} catch (error) {
			if (cancelled) return "cancelled";
			throw error;
		} finally {
			(0, _hutolu_core.endProgress)();
		}
	}
	async function downloadDirectoryArchive(url, target) {
		const name = /\.zip$/i.test(target.filename) ? target.filename : (target.filename || "archive") + ".zip";
		let cancelled = false;
		let handle = null;
		(0, _hutolu_core.beginProgress)({
			title: "正在打包 " + (target.dirPath || target.repo),
			cancelable: true,
			cancelText: "停止下载",
			onCancel: () => {
				cancelled = true;
				try {
					handle?.abort?.();
				} catch {}
			}
		});
		try {
			const buffer = await (0, _hutolu_core.requestBinary)(url, (loaded, total) => {
				if (total > 0) (0, _hutolu_core.updateProgress)(loaded, total, sizeText(loaded, total));
			}, (value) => {
				handle = value;
			});
			if (cancelled) return "cancelled";
			const bytes = _hutolu_core.zip.subset(buffer, target.dirPath);
			if (!await (0, _hutolu_core.saveBlobByManager)(bytes, name)) _hutolu_core.zip.save(bytes, name);
			return "done";
		} catch (error) {
			if (cancelled) return "cancelled";
			throw error;
		} finally {
			(0, _hutolu_core.endProgress)();
		}
	}
	async function downloadSource(source, target, plan = _hutolu_core.DEFAULT_DOWNLOAD_PLAN) {
		const url = buildUrl(source.url, target);
		if (!url) throw new Error("当前目标不支持这个加速源");
		if (source.mode === "redirect") {
			(0, _hutolu_core.openDownloadTab)(url, { active: true });
			return "opened";
		}
		if (target.type === "repo" && target.dirPath) return await downloadDirectoryArchive(url, target);
		return await downloadFile(url, target.filename || "download", plan);
	}
	async function measureLatency(source, target, onHandle) {
		const url = buildUrl(source.url, target);
		if (!url) return "error";
		const started = performance.now();
		try {
			await new Promise((resolve, reject) => {
				(0, _hutolu_core.gmRequest)({
					method: "GET",
					url,
					responseType: "arraybuffer",
					timeout: 5e3,
					headers: { Range: "bytes=0-0" }
				}, (handle) => onHandle?.(handle)).then((response) => {
					const status = Number(response.status) || 0;
					if (status >= 200 && status < 400) resolve();
					else reject(new Error("HTTP " + status));
				}, reject);
			});
		} catch (error) {
			return String(error?.message || error).includes("timeout") ? "timeout" : "error";
		}
		if (source.mode === "redirect") return "ok";
		return Math.round(performance.now() - started);
	}
	var PLAN_TYPES = [
		"release",
		"file",
		"dir",
		"repo"
	];
	function normalizeDownloadPlans(raw) {
		const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
		const plans = {};
		for (const type of PLAN_TYPES) plans[type] = (0, _hutolu_core.normalizeDownloadPlan)(source[type]);
		return plans;
	}
	function stateKey(slug) {
		return "hutolu-" + slug + "-state-v1";
	}
	var LINK_TYPES = [
		"release",
		"file",
		"dir",
		"repo"
	];
	function defaultPrefs(pkg) {
		return {
			custom: [],
			removed: [],
			disabled: [],
			seeded: false,
			tags: {},
			modes: {},
			titles: {},
			urls: {},
			channel: "",
			settings: {
				probes: { ...pkg.settings.probes },
				downloadPlans: normalizeDownloadPlans(pkg.settings.downloadPlans)
			}
		};
	}
	function sourceList$1(value) {
		if (!Array.isArray(value)) return [];
		return value.filter((item) => {
			if (!item || typeof item !== "object") return false;
			const source = item;
			return typeof source.title === "string" && typeof source.url === "string";
		});
	}
	function readStored(slug) {
		const stored = (0, _hutolu_core.readValue)(stateKey(slug), null);
		if (stored && typeof stored === "object" && !Array.isArray(stored)) return stored;
		if (typeof stored === "string") try {
			return JSON.parse(stored);
		} catch {}
		return null;
	}
	function loadPrefs(pkg) {
		const prefs = defaultPrefs(pkg);
		const data = readStored(pkg.slug);
		if (data && typeof data === "object") {
			prefs.custom = sourceList$1(data.custom);
			prefs.removed = Array.isArray(data.removed) ? data.removed.filter((item) => typeof item === "string") : [];
			prefs.disabled = Array.isArray(data.disabled) ? data.disabled.filter((item) => typeof item === "string") : [];
			prefs.tags = data.tags && typeof data.tags === "object" ? data.tags : {};
			prefs.modes = data.modes && typeof data.modes === "object" ? data.modes : {};
			prefs.titles = data.titles && typeof data.titles === "object" ? data.titles : {};
			prefs.urls = data.urls && typeof data.urls === "object" ? data.urls : {};
			prefs.channel = typeof data.channel === "string" ? data.channel : "";
			prefs.seeded = data.seeded === true;
			if (data.settings && typeof data.settings === "object") {
				const settings = data.settings;
				prefs.settings.probes = {
					...prefs.settings.probes,
					...settings.probes || {}
				};
				prefs.settings.downloadPlans = normalizeDownloadPlans(settings.downloadPlans);
			}
		}
		if (!prefs.seeded) {
			pkg.sources.forEach((source) => {
				if (source.disabled && !prefs.disabled.includes(source.url)) prefs.disabled.push(source.url);
			});
			prefs.seeded = true;
		}
		return prefs;
	}
	function savePrefs(slug, prefs) {
		(0, _hutolu_core.writeValue)(stateKey(slug), prefs);
	}
	function sourceItems(pkg, prefs) {
		const items = new Map();
		const add = (source, custom) => {
			const template = !custom && prefs.urls[source.host] || source.url;
			if (items.has(template)) return;
			const removed = !custom && prefs.removed.includes(template);
			const disabled = !removed && prefs.disabled.includes(template);
			const tags = (prefs.tags[template] || source.type).filter((tag) => LINK_TYPES.includes(tag));
			items.set(template, {
				...source,
				title: prefs.titles[template] || source.title,
				url: template,
				template,
				mode: prefs.modes[template] || source.mode || "download",
				tags: tags.length ? tags : ["release"],
				custom,
				removed,
				disabled
			});
		};
		pkg.sources.forEach((source) => add(source, false));
		prefs.custom.forEach((source) => add(source, true));
		return [...items.values()];
	}
	function normalizeTags(list) {
		const set = new Set(list.filter((tag) => LINK_TYPES.includes(tag)));
		return LINK_TYPES.filter((tag) => set.has(tag));
	}
	var ORIGIN = "https://github.com";
	var API = "https://api.github.com/repos/";
	var CACHE_MS$2 = 6e5;
	var CACHE_LIMIT$2 = 16;
	var LIST_LIMIT = 30;
	var listCache = new Map();
	var assetCache = new Map();
	var listInFlight = new Map();
	var assetInFlight = new Map();
	function remember(store, key, value) {
		store.set(key, {
			at: Date.now(),
			value
		});
		if (store.size > CACHE_LIMIT$2) {
			const oldest = [...store.entries()].sort((left, right) => left[1].at - right[1].at)[0];
			if (oldest) store.delete(oldest[0]);
		}
	}
	function cached(store, key) {
		const entry = store.get(key);
		if (!entry || Date.now() - entry.at >= CACHE_MS$2) return null;
		return entry.value;
	}
	function escape(value) {
		return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}
	function decode(value) {
		try {
			return decodeURIComponent(value);
		} catch {
			return value;
		}
	}
	function releasePageUrl(owner, repo, tag) {
		return ORIGIN + "/" + owner + "/" + repo + "/releases/tag/" + encodeURIComponent(tag);
	}
	function releasesPageUrl(owner, repo) {
		return ORIGIN + "/" + owner + "/" + repo + "/releases";
	}
	function expandedAssetsUrl(owner, repo, tag) {
		return ORIGIN + "/" + owner + "/" + repo + "/releases/expanded_assets/" + encodeURIComponent(tag);
	}
	function apiAssetsUrl(owner, repo, tag) {
		return API + owner + "/" + repo + "/releases/tags/" + encodeURIComponent(tag);
	}
	function parseSizeText(text) {
		const matched = /([\d.]+)\s*(B|KB|MB|GB|TB)/i.exec(String(text || ""));
		if (!matched) return 0;
		const value = Number(matched[1]);
		if (!Number.isFinite(value)) return 0;
		const index = [
			"B",
			"KB",
			"MB",
			"GB",
			"TB"
		].indexOf(matched[2].toUpperCase());
		return Math.round(value * Math.pow(1024, Math.max(0, index)));
	}
	function sizeFromRow(row) {
		for (const matched of row.matchAll(/([\d.]+)\s*(B|KB|MB|GB|TB)/gi)) {
			const start = matched.index || 0;
			const end = start + matched[0].length;
			if (/[0-9a-f]/i.test(row[start - 1] || "")) continue;
			if (/[a-z0-9_]/i.test(row[end] || "")) continue;
			const size = parseSizeText(matched[0]);
			if (size > 0) return size;
		}
		return 0;
	}
	function markLatest(list) {
		let latestIndex = -1;
		list.forEach((item, index) => {
			if (item.prerelease || !item.publishedAt) return;
			if (latestIndex < 0 || Date.parse(item.publishedAt) > Date.parse(list[latestIndex].publishedAt)) latestIndex = index;
		});
		if (latestIndex < 0) latestIndex = list.findIndex((item) => !item.prerelease);
		if (latestIndex < 0) latestIndex = 0;
		return list.map((item, index) => ({
			...item,
			latest: index === latestIndex
		}));
	}
	function releasesFromHtml(html, owner, repo) {
		const pattern = new RegExp("href=\"/" + escape(owner) + "/" + escape(repo) + "/releases/tag/([^\"/?#]+)\"", "g");
		const matches = [...html.matchAll(pattern)];
		const seen = new Set();
		const found = [];
		matches.forEach((match) => {
			const tag = decode(match[1] || "");
			if (!tag || seen.has(tag)) return;
			seen.add(tag);
			found.push({
				tag,
				index: match.index || 0
			});
		});
		const list = found.slice(0, LIST_LIMIT).map((item, index) => {
			const next = found[index + 1];
			const end = next ? next.index : Math.min(html.length, item.index + 2e4);
			const chunk = html.slice(item.index, end);
			const publishedAt = /<relative-time[^>]*datetime="([^"]+)"/i.exec(chunk)?.[1] || "";
			const title = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(chunk)?.[1] || "";
			return {
				tag: item.tag,
				name: stripTags(title) || item.tag,
				publishedAt,
				prerelease: /Pre-release|预发布/.test(chunk),
				latest: false,
				pageUrl: releasePageUrl(owner, repo, item.tag),
				assets: []
			};
		});
		if (list.length && list.every((item) => item.publishedAt)) list.sort((left, right) => Date.parse(right.publishedAt) - Date.parse(left.publishedAt));
		return markLatest(list);
	}
	function assetsFromHtml(html, tag) {
		const pattern = /<a\b[^>]*href="([^"]*\/releases\/download\/[^"]+)"[^>]*>/gi;
		const seen = new Set();
		const assets = [];
		for (const match of html.matchAll(pattern)) {
			const href = (match[1] || "").replace(/&amp;/g, "&");
			let pathname = "";
			try {
				pathname = new URL(href, ORIGIN).pathname;
			} catch {
				pathname = sanitizePath(href);
			}
			const segments = pathname.split("/").filter(Boolean);
			const name = decode(segments[segments.length - 1] || "");
			const owner = decode(segments[0] || "");
			const repo = decode(segments[1] || "");
			const assetTag = decode(segments[segments.length - 2] || "");
			if (!name || !owner || !repo) continue;
			if (segments.slice(2, 4).join("/") !== "releases/download") continue;
			if (tag && assetTag !== tag) continue;
			if (seen.has(name)) continue;
			seen.add(name);
			const start = match.index || 0;
			const tail = html.slice(start, start + 8e3);
			const end = tail.indexOf("</li>");
			const row = end >= 0 ? tail.slice(0, end) : tail;
			assets.push({
				name,
				size: sizeFromRow(row),
				url: ORIGIN + pathname
			});
		}
		return assets;
	}
	function sanitizePath(href) {
		if (/^https?:\/\//i.test(href)) try {
			return new URL(href).pathname;
		} catch {
			return href;
		}
		return href.startsWith("/") ? href : "/" + href;
	}
	function stripTags(value) {
		return String(value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
	}
	async function fetchPage(url) {
		const response = await fetch(url, {
			credentials: "include",
			cache: "no-store",
			signal: AbortSignal.timeout(15e3)
		});
		if (!response.ok) throw new Error("HTTP " + response.status);
		return response.text();
	}
	async function listFromHtml(owner, repo) {
		const html = await fetchPage(releasesPageUrl(owner, repo));
		const list = releasesFromHtml(html, owner, repo);
		if (!list.length) throw new Error(/Sign in to GitHub/i.test(html) ? "未登录" : "未解析到发行版");
		return list;
	}
	async function listFromApi(owner, repo) {
		const response = await (0, _hutolu_core.gmRequest)({
			method: "GET",
			url: API + owner + "/" + repo + "/releases?per_page=100",
			headers: {
				Accept: "application/vnd.github+json",
				"X-GitHub-Api-Version": "2022-11-28"
			},
			timeout: 15e3
		});
		const status = Number(response.status) || 0;
		if (status < 200 || status >= 300) throw new Error("HTTP " + status);
		const data = JSON.parse(String(response.responseText || ""));
		if (!Array.isArray(data)) throw new Error("数据格式不正确");
		return markLatest(data.filter((item) => item && !item.draft && item.tag_name).map((item) => ({
			tag: String(item.tag_name || ""),
			name: String(item.name || item.tag_name || ""),
			publishedAt: String(item.published_at || ""),
			prerelease: item.prerelease === true,
			latest: false,
			pageUrl: String(item.html_url || releasePageUrl(owner, repo, String(item.tag_name || ""))),
			assets: (item.assets || []).filter((asset) => asset && asset.name && asset.browser_download_url).map((asset) => ({
				name: String(asset.name),
				size: Number(asset.size) || 0,
				url: String(asset.browser_download_url)
			}))
		})));
	}
	async function assetsFromApi(owner, repo, tag) {
		const response = await (0, _hutolu_core.gmRequest)({
			method: "GET",
			url: apiAssetsUrl(owner, repo, tag),
			headers: {
				Accept: "application/vnd.github+json",
				"X-GitHub-Api-Version": "2022-11-28"
			},
			timeout: 15e3
		});
		const status = Number(response.status) || 0;
		if (status < 200 || status >= 300) throw new Error("HTTP " + status);
		return (JSON.parse(String(response.responseText || "")).assets || []).filter((asset) => asset && asset.name && asset.browser_download_url).map((asset) => ({
			name: String(asset.name),
			size: Number(asset.size) || 0,
			url: String(asset.browser_download_url)
		}));
	}
	function loadReleases(owner, repo) {
		if (!owner || !repo) return Promise.resolve([]);
		const key = owner + "/" + repo;
		const hit = cached(listCache, key);
		if (hit) return Promise.resolve(hit);
		const pending = listInFlight.get(key);
		if (pending) return pending;
		const task = (async () => {
			let list = [];
			try {
				list = await listFromHtml(owner, repo);
			} catch {
				list = [];
			}
			if (!list.length) list = await listFromApi(owner, repo);
			remember(listCache, key, list);
			return list;
		})();
		listInFlight.set(key, task);
		return task.finally(() => listInFlight.delete(key));
	}
	function loadReleaseAssets(owner, repo, tag) {
		if (!owner || !repo || !tag) return Promise.resolve([]);
		const key = owner + "/" + repo + "@" + tag;
		const hit = cached(assetCache, key);
		if (hit) return Promise.resolve(hit);
		const pending = assetInFlight.get(key);
		if (pending) return pending;
		const task = (async () => {
			let assets = [];
			try {
				assets = assetsFromHtml(await fetchPage(expandedAssetsUrl(owner, repo, tag)), tag);
			} catch {
				assets = [];
			}
			if (!assets.length) assets = await assetsFromApi(owner, repo, tag);
			remember(assetCache, key, assets);
			return assets;
		})();
		assetInFlight.set(key, task);
		return task.finally(() => assetInFlight.delete(key));
	}
	var LATENCY_KEY = "hutolu-GithubDownloadExt-latency-v1";
	var latencyTimer = 0;
	function readLatency() {
		const raw = _hutolu_core.gm.getValue(LATENCY_KEY, null);
		const out = {};
		if (!raw || typeof raw !== "object") return out;
		for (const [key, value] of Object.entries(raw)) {
			if (typeof key !== "string" || !key) continue;
			if (value === "ok" || value === "error" || value === "timeout") out[key] = value;
			else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
		}
		return out;
	}
	function saveLatency() {
		window.clearTimeout(latencyTimer);
		latencyTimer = window.setTimeout(() => _hutolu_core.gm.setValue(LATENCY_KEY, { ...latency$1 }), 400);
	}
	function clearLatency() {
		Object.keys(latency$1).forEach((key) => delete latency$1[key]);
		window.clearTimeout(latencyTimer);
		latencyTimer = 0;
		_hutolu_core.gm.setValue(LATENCY_KEY, {});
	}
	function setLatency(template, value) {
		latency$1[template] = value;
		saveLatency();
	}
	var prefs = (0, vue.reactive)(loadPrefs(PACKAGE));
	var target = (0, vue.ref)(parseTarget(location.href));
	var sources = (0, vue.computed)(() => sourceItems(bundle, prefs));
	var latency$1 = (0, vue.reactive)(readLatency());
	var testingMap = (0, vue.reactive)({});
	var busy = (0, vue.ref)(false);
	var testing = (0, vue.ref)(false);
	var started = (0, vue.ref)(false);
	var accelMode = (0, vue.ref)("download");
	var accelQuery = (0, vue.ref)("");
	var downloadPlans = (0, vue.computed)(() => normalizeDownloadPlans(prefs.settings.downloadPlans));
	function planOf(type) {
		return downloadPlans.value[type] || downloadPlans.value.file;
	}
	function toggleDownloadMode(type, mode) {
		if (type === "dir") return;
		const plans = normalizeDownloadPlans(prefs.settings.downloadPlans);
		const plan = plans[type];
		const index = plan.indexOf(mode);
		if (index >= 0) {
			if (plan.length <= 1) return;
			plan.splice(index, 1);
		} else {
			plan.push(mode);
			if (plan.length > 2) plan.shift();
		}
		prefs.settings.downloadPlans = plans;
		save();
	}
	var assetProfile = (0, vue.reactive)({
		os: _hutolu_core.platform.profile.os,
		arch: _hutolu_core.platform.profile.arch
	});
	_hutolu_core.platform.refine().then((profile) => {
		assetProfile.os = profile.os;
		assetProfile.arch = profile.arch;
	});
	var releases = (0, vue.ref)([]);
	var releasePhase = (0, vue.ref)("idle");
	var releaseToken = 0;
	var releaseKey = "";
	function releaseTarget(value) {
		if (!value) return false;
		if (value.type === "release") return true;
		return /\/releases\/(tag|latest)\//.test(value.pageUrl || "") || /\/releases\/(tag|latest)$/.test(value.pageUrl || "");
	}
	var isReleaseContext = (0, vue.computed)(() => releaseTarget(target.value));
	var isReleaseAsset = (0, vue.computed)(() => /\/releases\/(?:latest\/)?download\//.test(target.value?.url || ""));
	var latestRelease = (0, vue.computed)(() => releases.value.find((item) => item.latest) || releases.value[0] || null);
	var currentRelease = (0, vue.computed)(() => {
		if (!isReleaseContext.value) return null;
		const list = releases.value;
		if (!list.length) return null;
		const tag = target.value?.tag || "";
		if (tag) return list.find((item) => item.tag === tag) || null;
		return latestRelease.value;
	});
	var recommendedOf = (0, vue.computed)(() => {
		const release = currentRelease.value;
		return release ? recommendedAsset(release.assets, assetProfile) : null;
	});
	var compatibleOf = (0, vue.computed)(() => {
		const release = currentRelease.value;
		return release ? compatibleAssets(release.assets, assetProfile) : [];
	});
	var isLatest = (0, vue.computed)(() => !!currentRelease.value && !!latestRelease.value && currentRelease.value.tag === latestRelease.value.tag);
	var activeAssetName = (0, vue.computed)(() => target.value?.filename || "");
	var selectedCompatible = (0, vue.computed)(() => {
		if (!isReleaseAsset.value) return true;
		const name = activeAssetName.value;
		if (!name) return false;
		if (recommendedOf.value?.name === name) return true;
		return compatibleOf.value.some((item) => item.name === name);
	});
	var accelRecommendVisible = (0, vue.computed)(() => !!currentRelease.value && (!isLatest.value || !selectedCompatible.value || compatibleOf.value.length > 0));
	async function ensureAssets(owner, repo, release) {
		if (release.assets.length && release.assets.length < 30) return release;
		try {
			const assets = await loadReleaseAssets(owner, repo, release.tag);
			const index = releases.value.findIndex((item) => item.tag === release.tag);
			if (index >= 0) {
				releases.value[index] = {
					...releases.value[index],
					assets
				};
				return releases.value[index];
			}
			return {
				...release,
				assets
			};
		} catch {
			return release;
		}
	}
	function useAsset(asset, release = currentRelease.value) {
		const value = target.value;
		if (!value || !value.owner || !value.repo || !release) return;
		target.value = releaseAssetTarget(value.owner, value.repo, release.tag, asset);
	}
	async function loadReleaseList() {
		const value = target.value;
		if (!value || !releaseTarget(value) || !value.owner || !value.repo) return;
		const key = value.owner + "/" + value.repo;
		if (key !== releaseKey) {
			releaseKey = key;
			releases.value = [];
			releasePhase.value = "idle";
		}
		const token = ++releaseToken;
		releasePhase.value = "loading";
		try {
			const list = await loadReleases(value.owner, value.repo);
			if (token !== releaseToken) return;
			releases.value = list;
			releasePhase.value = "ready";
			if (!list.length) return;
			let release = currentRelease.value || latestRelease.value;
			if (!release) return;
			release = await ensureAssets(value.owner, value.repo, release);
			if (token !== releaseToken) return;
			if (isReleaseAsset.value) return;
			const pick = recommendedAsset(release.assets, assetProfile);
			if (pick) useAsset(pick, release);
		} catch {
			if (token !== releaseToken) return;
			releases.value = [];
			releasePhase.value = "error";
		}
	}
	async function selectRelease(tag) {
		const value = target.value;
		const owner = value?.owner || "";
		const repo = value?.repo || "";
		if (!owner || !repo) return;
		const release = releases.value.find((item) => item.tag === tag);
		if (!release) {
			(0, _hutolu_core.showToast)("未找到该发行版", "warning");
			return;
		}
		const full = await ensureAssets(owner, repo, release);
		const pick = recommendedAsset(full.assets, assetProfile);
		if (!pick) {
			const fallback = parseTarget(release.pageUrl);
			if (fallback) target.value = fallback;
			(0, _hutolu_core.showToast)("该发行版没有可下载资产，已回退源码归档", "warning");
			return;
		}
		useAsset(pick, full);
	}
	function save() {
		savePrefs(PACKAGE.slug, prefs);
	}
	function openTarget(href) {
		const next = parseTarget(href);
		if (next) {
			target.value = next;
			return true;
		}
		(0, _hutolu_core.showToast)("无法识别该 GitHub 链接", "warning");
		return false;
	}
	function refreshFromLocation() {
		target.value = parseTarget(location.href);
	}
	function toggleSource(item, enabled) {
		const template = item.template;
		if (enabled) {
			prefs.disabled = prefs.disabled.filter((value) => value !== template);
			prefs.removed = prefs.removed.filter((value) => value !== template);
		} else if (!prefs.disabled.includes(template)) prefs.disabled.push(template);
		save();
	}
	function removeSource(item) {
		if (item.custom) prefs.custom = prefs.custom.filter((source) => source.url !== item.template);
		else if (!prefs.removed.includes(item.template)) prefs.removed.push(item.template);
		prefs.disabled = prefs.disabled.filter((value) => value !== item.template);
		delete latency$1[item.template];
		save();
		saveLatency();
	}
	function restoreSource(item) {
		prefs.removed = prefs.removed.filter((value) => value !== item.template);
		prefs.disabled = prefs.disabled.filter((value) => value !== item.template);
		save();
	}
	function updateSource(item, input) {
		const nextUrl = input.url.trim();
		const title = input.title.trim() || item.title;
		if (!/^https?:\/\//i.test(nextUrl)) {
			(0, _hutolu_core.showToast)("地址需要以 http(s):// 开头", "warning");
			return false;
		}
		let host = item.host;
		try {
			host = new URL(nextUrl.replace(/<[^>]+>/g, "x")).hostname;
		} catch {
			(0, _hutolu_core.showToast)("地址格式不正确", "warning");
			return false;
		}
		const oldTemplate = item.template;
		if (item.custom) {
			const source = prefs.custom.find((entry) => entry.url === oldTemplate);
			if (source) {
				source.title = title;
				source.url = nextUrl;
				source.host = host;
			}
		} else if (nextUrl !== oldTemplate) prefs.urls[item.host] = nextUrl;
		prefs.titles[nextUrl] = title;
		if (input.mode) prefs.modes[nextUrl] = input.mode;
		if (input.tags) prefs.tags[nextUrl] = normalizeTags(input.tags);
		if (oldTemplate !== nextUrl) {
			const migrate = (list) => {
				const index = list.indexOf(oldTemplate);
				if (index >= 0) list[index] = nextUrl;
			};
			migrate(prefs.disabled);
			migrate(prefs.removed);
			if (!input.tags && prefs.tags[oldTemplate]) prefs.tags[nextUrl] = prefs.tags[oldTemplate];
			if (!input.mode && prefs.modes[oldTemplate]) prefs.modes[nextUrl] = prefs.modes[oldTemplate];
			delete prefs.tags[oldTemplate];
			delete prefs.modes[oldTemplate];
			delete prefs.titles[oldTemplate];
			prefs.titles[nextUrl] = title;
		}
		save();
		return true;
	}
	function addCustomSource(input) {
		const title = input.title.trim();
		const url = input.url.trim();
		if (!title || !/^https?:\/\//i.test(url)) {
			(0, _hutolu_core.showToast)("请填写名称与 http(s) 地址", "warning");
			return false;
		}
		if (prefs.custom.some((source) => source.url === url)) {
			(0, _hutolu_core.showToast)("该地址已存在", "warning");
			return false;
		}
		let host = "";
		try {
			host = new URL(url.replace(/<[^>]+>/g, "x")).hostname;
		} catch {
			(0, _hutolu_core.showToast)("地址格式不正确", "warning");
			return false;
		}
		prefs.custom.push({
			title,
			host,
			url,
			disabled: false,
			type: input.type
		});
		prefs.disabled = prefs.disabled.filter((value) => value !== url);
		prefs.modes[url] = input.mode || "download";
		prefs.tags[url] = normalizeTags(input.type);
		save();
		return true;
	}
	function setProbe(key, value) {
		const next = value.trim();
		if (next && !/^https?:\/\//i.test(next)) {
			(0, _hutolu_core.showToast)("探针地址需要以 http(s):// 开头", "warning");
			return;
		}
		prefs.settings.probes[key] = next;
		save();
	}
	function resetPrefs() {
		const defaults = defaultPrefs(PACKAGE);
		Object.assign(prefs, defaults);
		clearLatency();
		save();
	}
	function exportConfig() {
		return JSON.stringify({
			custom: prefs.custom,
			removed: prefs.removed,
			disabled: prefs.disabled,
			tags: prefs.tags,
			modes: prefs.modes,
			titles: prefs.titles,
			urls: prefs.urls,
			channel: prefs.channel,
			settings: prefs.settings
		}, null, 2);
	}
	function importConfig(text) {
		try {
			const data = JSON.parse(text);
			const defaults = defaultPrefs(PACKAGE);
			prefs.custom = Array.isArray(data.custom) ? sourceList$1(data.custom) : defaults.custom;
			prefs.removed = Array.isArray(data.removed) ? data.removed.filter((item) => typeof item === "string") : defaults.removed;
			prefs.disabled = Array.isArray(data.disabled) ? data.disabled.filter((item) => typeof item === "string") : defaults.disabled;
			prefs.tags = data.tags && typeof data.tags === "object" ? data.tags : defaults.tags;
			prefs.modes = data.modes && typeof data.modes === "object" ? data.modes : defaults.modes;
			prefs.titles = data.titles && typeof data.titles === "object" ? data.titles : defaults.titles;
			prefs.urls = data.urls && typeof data.urls === "object" ? data.urls : defaults.urls;
			prefs.channel = typeof data.channel === "string" ? data.channel : defaults.channel;
			const imported = data.settings;
			const probes = imported && imported.probes && typeof imported.probes === "object" ? Object.fromEntries(Object.entries(imported.probes).filter(([, value]) => typeof value === "string")) : {};
			prefs.settings = {
				probes: {
					...PACKAGE.settings.probes,
					...probes
				},
				downloadPlans: normalizeDownloadPlans(imported?.downloadPlans)
			};
			save();
			(0, _hutolu_core.showToast)("配置已导入", "success");
			return true;
		} catch {
			(0, _hutolu_core.showToast)("配置文件格式不正确", "error");
			return false;
		}
	}
	function availableSources(type, value = target.value) {
		const effective = value && value.type === "repo" && value.dirPath ? "dir" : type;
		return sources.value.filter((item) => !item.disabled && !item.removed && item.tags.includes(effective) && sourceUsable(item.url, value));
	}
	async function download(item) {
		const value = target.value;
		if (!value) {
			(0, _hutolu_core.showToast)("先选择一个下载目标", "warning");
			return;
		}
		if (busy.value) return;
		busy.value = true;
		try {
			const result = await downloadSource(item, value, planOf(value.type === "repo" && value.dirPath ? "dir" : value.type));
			if (result === "opened") (0, _hutolu_core.showToast)("已在新标签页打开", "success");
			else if (result === "cancelled") (0, _hutolu_core.showToast)("已停止下载", "info");
			else (0, _hutolu_core.showToast)("已开始下载 " + (value.filename || "文件"), "success");
		} catch (error) {
			(0, _hutolu_core.showToast)("下载失败：" + String(error?.message || error), "error");
		} finally {
			busy.value = false;
		}
	}
	function probeTarget(type) {
		const href = String(prefs.settings.probes[type] || PACKAGE.settings.probes[type] || "").trim();
		return href ? parseTarget(href) : null;
	}
	async function testSource(item) {
		if (!target.value || testingMap[item.template]) return;
		const probe = probeTarget(target.value.type) || target.value;
		testingMap[item.template] = true;
		try {
			const value = await measureLatency(item, probe);
			setLatency(item.template, value);
			return value;
		} finally {
			delete testingMap[item.template];
		}
	}
	var TEST_CONCURRENCY = 16;
	async function testAll(mode) {
		if (!target.value || testing.value) return;
		const currentTarget = target.value;
		const probe = probeTarget(currentTarget.type) || currentTarget;
		const list = availableSources(currentTarget.type === "repo" && currentTarget.dirPath ? "dir" : currentTarget.type, probe).filter((item) => !mode || item.mode === mode);
		if (!list.length) return;
		let cancelled = false;
		let done = 0;
		let nextIndex = 0;
		const handles = new Set();
		testing.value = true;
		(0, _hutolu_core.beginProgress)({
			title: "正在测试加速源…",
			total: list.length,
			cancelable: true,
			cancelText: "停止测速",
			onCancel: () => {
				cancelled = true;
				handles.forEach((handle) => {
					try {
						handle.abort?.();
					} catch {}
				});
				handles.clear();
			}
		});
		const worker = async () => {
			while (!cancelled) {
				const index = nextIndex++;
				if (index >= list.length) return;
				const item = list[index];
				testingMap[item.template] = true;
				let handle = null;
				try {
					const value = await measureLatency(item, probe, (itemHandle) => {
						handle = itemHandle;
						handles.add(itemHandle);
					});
					if (!cancelled) setLatency(item.template, value);
				} catch {
					if (!cancelled) setLatency(item.template, "error");
				} finally {
					if (handle) handles.delete(handle);
					delete testingMap[item.template];
					done++;
					(0, _hutolu_core.updateProgress)(done);
				}
			}
		};
		try {
			await Promise.all(Array.from({ length: Math.min(TEST_CONCURRENCY, list.length) }, (_, index) => {
				return new Promise((resolve) => {
					window.setTimeout(() => {
						worker().then(resolve);
					}, index * 20);
				});
			}));
		} finally {
			list.forEach((item) => {
				delete testingMap[item.template];
			});
			testing.value = false;
			(0, _hutolu_core.endProgress)();
		}
	}
	function latencyScore(value) {
		if (typeof value === "number") return value;
		if (value === "ok") return 0;
		return Number.POSITIVE_INFINITY;
	}
	function sortByLatency(list) {
		return [...list].sort((left, right) => {
			const leftValue = latency$1[left.template];
			const rightValue = latency$1[right.template];
			const a = _hutolu_core.latency.rank(leftValue);
			const b = _hutolu_core.latency.rank(rightValue);
			if (a !== b) return a - b;
			if (a === 0) {
				const diff = latencyScore(leftValue) - latencyScore(rightValue);
				if (diff) return diff;
			}
			if (left.custom !== right.custom) return left.custom ? -1 : 1;
			return left.title.localeCompare(right.title);
		});
	}
	async function checkUpdate(channel) {
		const url = channel && _hutolu_core.META.channels[channel] || _hutolu_core.META.updateUrl;
		if (!url) return null;
		try {
			const response = await (0, _hutolu_core.gmRequest)({
				method: "GET",
				url,
				timeout: 15e3
			});
			const text = String(response.responseText || "");
			const remote = /\/\/\s*@version\s+(\S+)/.exec(text)?.[1] || "";
			const current = "（当前 v" + _hutolu_core.META.version + "）";
			if (!remote) return {
				kind: "latest",
				text: "v" + _hutolu_core.META.version
			};
			const compared = (0, _hutolu_core.compareVersion)(remote, _hutolu_core.META.version);
			if (compared > 0) return {
				kind: "newer",
				text: "v" + remote + current,
				href: url,
				remote
			};
			if (compared < 0) return {
				kind: "older",
				text: "该通道 v" + remote + current,
				href: url,
				remote
			};
			return {
				kind: "latest",
				text: "v" + _hutolu_core.META.version,
				remote
			};
		} catch {
			return null;
		}
	}
	function resetReleaseState() {
		releaseToken++;
		releaseKey = "";
		releases.value = [];
		releasePhase.value = "idle";
	}
	var commitInfo = (0, vue.ref)(null);
	var commitPhase = (0, vue.ref)("idle");
	var commitError = (0, vue.ref)("");
	var commitToken = 0;
	var dirScope = (0, vue.ref)(null);
	function syncDirScope(value) {
		const scope = dirScope.value;
		let next = !!value && !!scope && value.type !== "release" && value.owner === scope.owner && value.repo === scope.repo && (value.ref || "HEAD") === (scope.ref || "HEAD") ? scope : null;
		if (value && value.type === "repo" && !!value.dirPath && value.pageUrl.includes("/tree/")) {
			if (!next || next.dirPath !== value.dirPath) next = {
				owner: value.owner,
				repo: value.repo,
				ref: value.ref,
				dirPath: value.dirPath
			};
		} else if (next && value && value.type === "file" && (value.dirPath || "") !== next.dirPath) next = null;
		dirScope.value = next;
	}
	function inDirScope(value) {
		const scope = dirScope.value;
		return !!value && !!scope && value.owner === scope.owner && value.repo === scope.repo && (value.ref || "HEAD") === (scope.ref || "HEAD") && (value.dirPath || "") === scope.dirPath;
	}
	function commitQueryTarget(value) {
		if (value.type === "file" && inDirScope(value)) {
			const scope = dirScope.value;
			const dir = scope.dirPath ? "/" + scope.dirPath.split("/").filter(Boolean).map(encodeURIComponent).join("/") : "";
			const scoped = parseTarget(CANONICAL_ORIGIN + "/" + scope.owner + "/" + scope.repo + "/tree/" + encodeURIComponent(scope.ref || "HEAD") + dir);
			if (scoped) return scoped;
		}
		return value;
	}
	async function loadCommit() {
		const value = target.value;
		const token = ++commitToken;
		if (!value || !value.owner || !value.repo || value.requiresUrlTemplate) {
			commitInfo.value = null;
			commitPhase.value = "idle";
			commitError.value = "";
			return;
		}
		commitPhase.value = "loading";
		commitError.value = "";
		try {
			const info = await loadCommitInfo(commitQueryTarget(value));
			if (token !== commitToken) return;
			commitInfo.value = info;
			commitPhase.value = "ready";
		} catch (error) {
			if (token !== commitToken) return;
			commitInfo.value = null;
			commitError.value = String(error?.message || error);
			commitPhase.value = "error";
		}
	}
	(0, vue.watch)([() => _hutolu_core.panel.open, target], ([open]) => {
		if (!open) return;
		if (isReleaseContext.value) loadReleaseList();
		else resetReleaseState();
		syncDirScope(target.value);
		loadCommit();
	}, { immediate: true });
	var { gate, scene, disabled, authUntil, graceUntil, canSkip, blocked, obtain, configs, banner, initGate, retryGate, submitGate, continueGate, skipGate, syncConfig, pullConfig, refreshConfig } = (0, _hutolu_core.createGate)({
		scriptId: PACKAGE.slug,
		started,
		disabled: () => !bundle.enabled,
		extraConfigs: {
			items: () => [{
				key: "script",
				localVersion: scriptConfig.get()?.version || 0,
				remoteVersion: scriptConfig.get()?.remoteVersion || (scriptConfig.get() && !scriptConfig.get().fromCache ? scriptConfig.get().version : 0),
				at: scriptConfig.get()?.at || 0,
				failed: !!scriptConfig.get()?.failed,
				error: scriptConfig.get()?.error || "",
				busy: scriptConfigState.busy
			}],
			sync: () => pullScriptConfig()
		}
	});
	var mdiAlertCircle = "M13,13H11V7H13M13,17H11V15H13M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z";
	var mdiArchiveArrowDownOutline = "M20 21H4V10H6V19H18V10H20V21M3 3H21V9H3V3M5 5V7H19V5M10.5 11V14H8L12 18L16 14H13.5V11";
	var mdiArrowRight = "M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z";
	var mdiCheckCircle = "M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z";
	var mdiChevronDown = "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z";
	var mdiChevronUp = "M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z";
	var mdiClose = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";
	var mdiCloudDownload = "M6.5 20Q4.22 20 2.61 18.43 1 16.85 1 14.58 1 12.63 2.17 11.1 3.35 9.57 5.25 9.15 5.83 7.13 7.39 5.75 8.95 4.38 11 4.08V12.15L9.4 10.6L8 12L12 16L16 12L14.6 10.6L13 12.15V4.08Q15.58 4.43 17.29 6.39 19 8.35 19 11 20.73 11.2 21.86 12.5 23 13.78 23 15.5 23 17.38 21.69 18.69 20.38 20 18.5 20Z";
	var mdiContentCopy = "M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z";
	var mdiCursorDefault = "M13.64,21.97C13.14,22.21 12.54,22 12.31,21.5L10.13,16.76L7.62,18.78C7.45,18.92 7.24,19 7,19A1,1 0 0,1 6,18V3A1,1 0 0,1 7,2C7.24,2 7.47,2.09 7.64,2.23L7.65,2.22L19.14,11.86C19.57,12.22 19.62,12.85 19.27,13.27C19.12,13.45 18.91,13.57 18.7,13.61L15.54,14.23L17.74,18.96C18,19.46 17.76,20.05 17.26,20.28L13.64,21.97Z";
	var mdiDelete = "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z";
	var mdiDotsHorizontal = "M16,12A2,2 0 0,1 18,10A2,2 0 0,1 20,12A2,2 0 0,1 18,14A2,2 0 0,1 16,12M10,12A2,2 0 0,1 12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12M4,12A2,2 0 0,1 6,10A2,2 0 0,1 8,12A2,2 0 0,1 6,14A2,2 0 0,1 4,12Z";
	var mdiDownload = "M5,20H19V18H5M19,9H15V3H9V9H5L12,16L19,9Z";
	var mdiFileDocumentOutline = "M6,2A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6M6,4H13V9H18V20H6V4M8,12V14H16V12H8M8,16V18H13V16H8Z";
	var mdiFilterVariant = "M6,13H18V11H6M3,6V8H21V6M10,18H14V16H10V18Z";
	var mdiFolder = "M10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6H12L10,4Z";
	var mdiFolderDownloadOutline = "M20 18H4V8H20M20 6H12L10 4H4A2 2 0 0 0 2 6V18A2 2 0 0 0 4 20H20A2 2 0 0 0 22 18V8A2 2 0 0 0 20 6M14 9H16V13H19L15 17L11 13H14Z";
	var mdiLightningBolt = "M11 15H6L13 1V9H18L11 23V15Z";
	var mdiLinkVariant = "M10.59,13.41C11,13.8 11,14.44 10.59,14.83C10.2,15.22 9.56,15.22 9.17,14.83C7.22,12.88 7.22,9.71 9.17,7.76V7.76L12.71,4.22C14.66,2.27 17.83,2.27 19.78,4.22C21.73,6.17 21.73,9.34 19.78,11.29L18.29,12.78C18.3,11.96 18.17,11.14 17.89,10.36L18.36,9.88C19.54,8.71 19.54,6.81 18.36,5.64C17.19,4.46 15.29,4.46 14.12,5.64L10.59,9.17C9.41,10.34 9.41,12.24 10.59,13.41M13.41,9.17C13.8,8.78 14.44,8.78 14.83,9.17C16.78,11.12 16.78,14.29 14.83,16.24V16.24L11.29,19.78C9.34,21.73 6.17,21.73 4.22,19.78C2.27,17.83 2.27,14.66 4.22,12.71L5.71,11.22C5.7,12.04 5.83,12.86 6.11,13.65L5.64,14.12C4.46,15.29 4.46,17.19 5.64,18.36C6.81,19.54 8.71,19.54 9.88,18.36L13.41,14.83C14.59,13.66 14.59,11.76 13.41,10.59C13,10.2 13,9.56 13.41,9.17Z";
	var mdiLockOutline = "M12,17C10.89,17 10,16.1 10,15C10,13.89 10.89,13 12,13A2,2 0 0,1 14,15A2,2 0 0,1 12,17M18,20V10H6V20H18M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V10C4,8.89 4.89,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z";
	var mdiMemory = "M17,17H7V7H17M21,11V9H19V7C19,5.89 18.1,5 17,5H15V3H13V5H11V3H9V5H7C5.89,5 5,5.89 5,7V9H3V11H5V13H3V15H5V17A2,2 0 0,0 7,19H9V21H11V19H13V21H15V19H17A2,2 0 0,0 19,17V15H21V13H19V11M13,13H11V11H13M15,9H9V15H15V9Z";
	var mdiOpenInNew = "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z";
	var mdiPencil = "M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z";
	var mdiPlus = "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z";
	var mdiRefresh = "M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z";
	var mdiRestore = "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z";
	var mdiSourceCommit = "M17,12C17,14.42 15.28,16.44 13,16.9V21H11V16.9C8.72,16.44 7,14.42 7,12C7,9.58 8.72,7.56 11,7.1V3H13V7.1C15.28,7.56 17,9.58 17,12M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9Z";
	var mdiSourceRepository = "M6,2H18A2,2 0 0,1 20,4V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2M12.75,13.5C15.5,13.5 16.24,11.47 16.43,10.4C17.34,10.11 18,9.26 18,8.25C18,7 17,6 15.75,6C14.5,6 13.5,7 13.5,8.25C13.5,9.19 14.07,10 14.89,10.33C14.67,11 14,12 12,12C10.62,12 9.66,12.35 9,12.84V8.87C9.87,8.56 10.5,7.73 10.5,6.75C10.5,5.5 9.5,4.5 8.25,4.5C7,4.5 6,5.5 6,6.75C6,7.73 6.63,8.56 7.5,8.87V15.13C6.63,15.44 6,16.27 6,17.25C6,18.5 7,19.5 8.25,19.5C9.5,19.5 10.5,18.5 10.5,17.25C10.5,16.32 9.94,15.5 9.13,15.18C9.41,14.5 10.23,13.5 12.75,13.5M8.25,16.5A0.75,0.75 0 0,1 9,17.25A0.75,0.75 0 0,1 8.25,18A0.75,0.75 0 0,1 7.5,17.25A0.75,0.75 0 0,1 8.25,16.5M8.25,6A0.75,0.75 0 0,1 9,6.75A0.75,0.75 0 0,1 8.25,7.5A0.75,0.75 0 0,1 7.5,6.75A0.75,0.75 0 0,1 8.25,6M15.75,7.5A0.75,0.75 0 0,1 16.5,8.25A0.75,0.75 0 0,1 15.75,9A0.75,0.75 0 0,1 15,8.25A0.75,0.75 0 0,1 15.75,7.5Z";
	var mdiSpeedometer = "M12,16A3,3 0 0,1 9,13C9,11.88 9.61,10.9 10.5,10.39L20.21,4.77L14.68,14.35C14.18,15.33 13.17,16 12,16M12,3C13.81,3 15.5,3.5 16.97,4.32L14.87,5.53C14,5.19 13,5 12,5A8,8 0 0,0 4,13C4,15.21 4.89,17.21 6.34,18.65H6.35C6.74,19.04 6.74,19.67 6.35,20.06C5.96,20.45 5.32,20.45 4.93,20.07V20.07C3.12,18.26 2,15.76 2,13A10,10 0 0,1 12,3M22,13C22,15.76 20.88,18.26 19.07,20.07V20.07C18.68,20.45 18.05,20.45 17.66,20.06C17.27,19.67 17.27,19.04 17.66,18.65V18.65C19.11,17.2 20,15.21 20,13C20,12 19.81,11 19.46,10.1L20.67,8C21.5,9.5 22,11.18 22,13Z";
	var mdiStop = "M18,18H6V6H18V18Z";
	var mdiSubdirectoryArrowRight = "M19,15L13,21L11.58,19.58L15.17,16H4V4H6V14H15.17L11.58,10.42L13,9L19,15Z";
	var mdiTag = "M5.5,7A1.5,1.5 0 0,1 4,5.5A1.5,1.5 0 0,1 5.5,4A1.5,1.5 0 0,1 7,5.5A1.5,1.5 0 0,1 5.5,7M21.41,11.58L12.41,2.58C12.05,2.22 11.55,2 11,2H4C2.89,2 2,2.89 2,4V11C2,11.55 2.22,12.05 2.59,12.41L11.58,21.41C11.95,21.77 12.45,22 13,22C13.55,22 14.05,21.77 14.41,21.41L21.41,14.41C21.78,14.05 22,13.55 22,13C22,12.44 21.77,11.94 21.41,11.58Z";
	var mdiTrayArrowDown = "M2 12H4V17H20V12H22V17C22 18.11 21.11 19 20 19H4C2.9 19 2 18.11 2 17V12M12 15L17.55 9.54L16.13 8.13L13 11.25V2H11V11.25L7.88 8.13L6.46 9.55L12 15Z";
	var mdiUndo = "M12.5,8C9.85,8 7.45,9 5.6,10.6L2,7V16H11L7.38,12.38C8.77,11.22 10.54,10.5 12.5,10.5C16.04,10.5 19.05,12.81 20.1,16L22.47,15.22C21.08,11.03 17.15,8 12.5,8Z";
	var mdiUpload = "M9,16V10H5L12,3L19,10H15V16H9M5,20V18H19V20H5Z";
	var CACHE_MS$1 = 3e5;
	var CACHE_LIMIT$1 = 24;
	var cache$1 = new Map();
	var inFlight$1 = new Map();
	function normalizeDir$1(value) {
		return String(value || "").replace(/^\/+|\/+$/g, "");
	}
	function parentOf(pathname) {
		const parts = String(pathname || "").split("/").filter(Boolean);
		parts.pop();
		return parts.join("/");
	}
	function cleanName(value) {
		return String(value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
	}
	function sortEntries(entries) {
		return [...entries].sort((left, right) => {
			if (left.type !== right.type) return left.type === "directory" ? -1 : 1;
			return left.name.localeCompare(right.name, "zh-CN");
		});
	}
	function collectItemArrays(node, result, depth = 0, count = { value: 0 }) {
		if (depth > 12 || count.value > 8e3 || !node || typeof node !== "object") return;
		count.value++;
		if (Array.isArray(node)) {
			if (node.length && node.every((item) => item && typeof item === "object" && typeof item.name === "string" && typeof item.path === "string")) result.push(node);
			node.forEach((item) => collectItemArrays(item, result, depth + 1, count));
			return;
		}
		Object.values(node).forEach((value) => collectItemArrays(value, result, depth + 1, count));
	}
	function entriesFromJson(html, dirPath) {
		const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)];
		const dir = normalizeDir$1(dirPath);
		let best = [];
		for (const match of scripts) {
			let data;
			try {
				data = JSON.parse(match[1]);
			} catch {
				continue;
			}
			const arrays = [];
			collectItemArrays(data, arrays);
			for (const items of arrays) {
				const entries = items.map((item) => {
					const value = item;
					const pathname = String(value.path || "").replace(/^\/+|\/+$/g, "");
					if (!pathname || parentOf(pathname) !== dir) return null;
					const type = value.contentType === "directory" ? "directory" : "file";
					return {
						name: String(value.name || pathname.split("/").pop() || ""),
						path: pathname,
						type
					};
				}).filter((entry) => !!entry);
				if (entries.length > best.length) best = entries;
			}
		}
		return sortEntries(best);
	}
	function entriesFromAnchors(html, target) {
		const dir = normalizeDir$1(target.dirPath);
		const ref = String(target.ref || "");
		const entries = [];
		const seen = new Set();
		for (const match of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
			const href = match[1].replace(/&amp;/g, "&");
			let url;
			try {
				url = new URL(href, target.pageUrl || location.href);
			} catch {
				continue;
			}
			const seg = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
			if (seg.length < 5) continue;
			const kind = seg[2];
			if (kind !== "blob" && kind !== "tree") continue;
			const refIndex = 3;
			const rest = seg.slice(4);
			if (!ref || seg[refIndex] !== ref) continue;
			const dirParts = dir ? dir.split("/") : [];
			if (dirParts.length && rest.length !== dirParts.length + 1) continue;
			if (dirParts.some((part, index) => rest[index] !== part)) continue;
			const name = rest[rest.length - 1];
			const pathname = [...dirParts, name].join("/");
			if (!name || seen.has(pathname)) continue;
			seen.add(pathname);
			entries.push({
				name: cleanName(match[2]) || name,
				path: pathname,
				type: kind === "tree" ? "directory" : "file"
			});
		}
		return sortEntries(entries);
	}
	function parseTreeHtml(html, target) {
		const fromJson = entriesFromJson(html, target.dirPath);
		if (fromJson.length) return fromJson;
		const fromAnchors = entriesFromAnchors(html, target);
		if (fromAnchors.length) return fromAnchors;
		return [];
	}
	function treePageUrl(target) {
		if (target.pageUrl) return target.pageUrl;
		const ref = encodeURIComponent(target.ref || "HEAD");
		const dir = normalizeDir$1(target.dirPath).split("/").filter(Boolean).map(encodeURIComponent).join("/");
		return "https://github.com/" + target.owner + "/" + target.repo + "/tree/" + ref + (dir ? "/" + dir : "");
	}
	function rawFileUrl(target, pathname) {
		const ref = encodeURIComponent(target.ref || "HEAD");
		const path = normalizeDir$1(pathname).split("/").filter(Boolean).map(encodeURIComponent).join("/");
		return "https://github.com/" + target.owner + "/" + target.repo + "/raw/" + ref + "/" + path;
	}
	async function loadTree(target) {
		const url = treePageUrl(target);
		const key = url + "\0" + normalizeDir$1(target.dirPath);
		const cached = cache$1.get(key);
		if (cached && Date.now() - cached.at < CACHE_MS$1) return cached.entries;
		const pending = inFlight$1.get(key);
		if (pending) return pending;
		const request = (async () => {
			const response = await fetch(url, {
				credentials: "include",
				cache: "no-store",
				signal: AbortSignal.timeout(15e3)
			});
			if (!response.ok) throw new Error("HTTP " + response.status);
			const html = await response.text();
			const login = /<title>\s*Sign in to GitHub/i.test(html);
			const entries = parseTreeHtml(html, target);
			if (!entries.length && login) throw new Error("无法读取目录内容");
			cache$1.set(key, {
				at: Date.now(),
				entries
			});
			if (cache$1.size > CACHE_LIMIT$1) {
				const oldest = [...cache$1.entries()].sort((left, right) => left[1].at - right[1].at)[0];
				if (oldest) cache$1.delete(oldest[0]);
			}
			return entries;
		})();
		inFlight$1.set(key, request);
		try {
			return await request;
		} finally {
			inFlight$1.delete(key);
		}
	}
	var CACHE_MS = 3e5;
	var CACHE_LIMIT = 12;
	var MAX_DIRS = 300;
	var MAX_FILES = 5e3;
	var MAX_DEPTH = 24;
	var cache = new Map();
	var inFlight = new Map();
	function normalizeDir(value) {
		return String(value || "").replace(/^\/+|\/+$/g, "");
	}
	function refSegments(ref) {
		return encodeURIComponent(String(ref || "HEAD"));
	}
	function dirFileKey(owner, repo, ref, dirPath) {
		return [
			owner,
			repo,
			ref || "HEAD",
			normalizeDir(dirPath)
		].join("\0");
	}
	function treeApiUrl(target) {
		if (!target.owner || !target.repo) return "";
		return "https://api.github.com/repos/" + target.owner + "/" + target.repo + "/git/trees/" + refSegments(target.ref) + "?recursive=1";
	}
	function parseTreeApi(body, dirPath) {
		if (!body || typeof body !== "object") return null;
		const tree = body.tree;
		if (!Array.isArray(tree)) return null;
		const dir = normalizeDir(dirPath);
		const prefix = dir ? dir + "/" : "";
		const files = [];
		const skipped = [];
		for (const item of tree) {
			if (!item || typeof item !== "object") continue;
			const entry = item;
			const path = String(entry.path || "").replace(/^\/+|\/+$/g, "");
			if (!path) continue;
			const relative = prefix ? path.startsWith(prefix) ? path.slice(prefix.length) : "" : path;
			if (!relative || relative === dir) continue;
			if (entry.type === "tree") continue;
			if (entry.type === "commit") {
				skipped.push({
					path: relative,
					reason: "submodule"
				});
				continue;
			}
			if (String(entry.mode || "") === "120000") {
				skipped.push({
					path: relative,
					reason: "symlink"
				});
				continue;
			}
			files.push({
				path: relative,
				size: Number(entry.size) || 0
			});
		}
		files.sort((left, right) => left.path.localeCompare(right.path, "zh-CN"));
		skipped.sort((left, right) => left.path.localeCompare(right.path, "zh-CN"));
		return {
			files,
			skipped,
			truncated: !!body.truncated,
			via: "api"
		};
	}
	function treeStrategy(result) {
		if (!result) return "html";
		if (result.truncated) return "api-truncated";
		if (!result.files.length) return "api-empty";
		return "api";
	}
	function subdirTarget(target, dirPath) {
		return {
			...target,
			pageUrl: "",
			dirPath: normalizeDir(dirPath)
		};
	}
	function joinPath(dirPath, path) {
		const dir = normalizeDir(dirPath);
		return dir ? dir + "/" + normalizeDir(path) : normalizeDir(path);
	}
	function fileTargetOf(dir, path) {
		const relative = normalizeDir(path);
		if (!relative) return null;
		const full = joinPath(dir.dirPath, relative);
		if (!full) return null;
		return parseTarget(rawFileUrl(dir, full));
	}
	async function loadDirFilesViaHtml(target, handlers) {
		const root = normalizeDir(target.dirPath);
		const files = [];
		const queue = [root];
		const seen = new Set();
		let dirs = 0;
		while (queue.length) {
			const dir = queue.shift();
			if (seen.has(dir)) continue;
			seen.add(dir);
			dirs++;
			if (dirs > MAX_DIRS) throw new Error("目录数量超过 300，请改用整包归档");
			if (dir.split("/").filter(Boolean).length > MAX_DEPTH) throw new Error("目录层级超过 24，请改用整包归档");
			if (handlers?.signal?.aborted) throw new Error("aborted");
			handlers?.onProgress?.("正在读取目录（" + dirs + "）…");
			const entries = await loadTree(subdirTarget(target, dir));
			const prefix = dir ? dir + "/" : "";
			for (const entry of entries) {
				const relative = entry.path.startsWith(prefix) ? entry.path.slice(prefix.length) : entry.path;
				if (!relative) continue;
				if (entry.type === "directory") {
					queue.push(entry.path);
					continue;
				}
				files.push({
					path: relative,
					size: 0
				});
				if (files.length > MAX_FILES) throw new Error("文件数量超过 5000，请改用整包归档");
			}
		}
		files.sort((left, right) => left.path.localeCompare(right.path, "zh-CN"));
		if (!files.length) throw new Error("目录里没有可下载的文件");
		return {
			files,
			skipped: [],
			truncated: false,
			via: "html"
		};
	}
	async function loadDirFiles(target, handlers) {
		const key = dirFileKey(target.owner, target.repo, target.ref, target.dirPath);
		const cached = cache.get(key);
		if (cached && Date.now() - cached.at < CACHE_MS) return cached.result;
		const pending = inFlight.get(key);
		if (pending) return pending;
		const request = (async () => {
			let note = "";
			const api = treeApiUrl(target);
			if (api) try {
				const response = await (0, _hutolu_core.gmRequest)({
					method: "GET",
					url: api,
					headers: {
						Accept: "application/vnd.github+json",
						"X-GitHub-Api-Version": "2022-11-28"
					},
					timeout: 2e4
				});
				const status = Number(response.status) || 0;
				if (status >= 200 && status < 300) {
					let body = null;
					try {
						body = JSON.parse(String(response.responseText || ""));
					} catch {
						body = null;
					}
					const parsed = parseTreeApi(body, target.dirPath);
					const strategy = treeStrategy(parsed);
					if (strategy === "api" && parsed) {
						cache.set(key, {
							at: Date.now(),
							result: parsed
						});
						if (cache.size > CACHE_LIMIT) {
							const oldest = [...cache.entries()].sort((left, right) => left[1].at - right[1].at)[0];
							if (oldest) cache.delete(oldest[0]);
						}
						return parsed;
					}
					note = strategy === "api-truncated" ? "目录太大，GitHub API 清单被截断，已改用页面读取" : "GitHub API 没有返回文件清单，已改用页面读取";
				} else if (status === 403 || status === 429) note = "GitHub API 限流（HTTP " + status + "），已改用页面读取";
				else note = "GitHub API 读取失败（HTTP " + status + "），已改用页面读取";
			} catch (error) {
				note = "GitHub API 读取失败，已改用页面读取";
			}
			const result = await loadDirFilesViaHtml(target, handlers);
			return note ? {
				...result,
				note
			} : result;
		})();
		inFlight.set(key, request);
		try {
			return await request;
		} finally {
			inFlight.delete(key);
		}
	}
	function zipRootName(dirPath, repo) {
		const parts = String(dirPath || "").split("/").filter(Boolean);
		return parts[parts.length - 1] || repo || "archive";
	}
	function zipStamp(date = new Date()) {
		const pad = (value) => String(value).padStart(2, "0");
		return String(date.getFullYear()) + pad(date.getMonth() + 1) + pad(date.getDate()) + "-" + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
	}
	function entryName(root, path) {
		return (0, _hutolu_core.sanitizeEntryName)(root + "/" + path);
	}
	function createDirItems(files, route = "direct") {
		return files.map((file) => ({
			id: file.path,
			path: file.path,
			size: file.size,
			route,
			assigned: "",
			status: "pending",
			loaded: 0,
			total: file.size,
			attempts: 0,
			template: "",
			error: "",
			checkState: "idle",
			checkText: ""
		}));
	}
	var DIR_STATUS_ORDER = {
		loading: 0,
		failed: 1,
		pending: 2,
		saved: 3,
		done: 4
	};
	function sortDirFiles(items) {
		return [...items].sort((left, right) => DIR_STATUS_ORDER[left.status] - DIR_STATUS_ORDER[right.status] || left.path.localeCompare(right.path, "zh-CN"));
	}
	function assignShard(items, pool, cursor) {
		for (const item of items) {
			if (item.route !== "shard" || !pool.length) {
				item.assigned = "";
				continue;
			}
			item.assigned = pool[cursor.index++ % pool.length].template;
		}
	}
	function nextSource(pool, cursor, used) {
		let guard = 0;
		while (pool.length && guard++ < pool.length * 2) {
			const source = pool[cursor.index++ % pool.length];
			if (used.has(source.template)) continue;
			used.add(source.template);
			return source;
		}
		return null;
	}
	function planAttempts(input) {
		const retries = Math.max(0, input.retries ?? 2);
		const pool = input.pool;
		const cursor = input.cursor;
		const used = new Set(input.exclude || []);
		const direct = {
			kind: "direct",
			template: "",
			url: input.directUrl
		};
		const attempts = [];
		if (input.item.route === "direct") {
			attempts.push(direct);
			for (let i = 0; i < retries; i++) {
				const source = pool.length ? nextSource(pool, cursor, used) : null;
				if (!source) {
					attempts.push(direct);
					continue;
				}
				const url = input.shardUrl(source.template);
				if (url) attempts.push({
					kind: "shard",
					template: source.template,
					url
				});
				else attempts.push(direct);
			}
			return attempts;
		}
		const first = input.item.assigned;
		if (first && !used.has(first)) {
			used.add(first);
			const url = input.shardUrl(first);
			if (url) attempts.push({
				kind: "shard",
				template: first,
				url
			});
		}
		if (!attempts.length) {
			const source = pool.length ? nextSource(pool, cursor, used) : null;
			const url = source ? input.shardUrl(source.template) : "";
			if (source && url) attempts.push({
				kind: "shard",
				template: source.template,
				url
			});
			else if (input.directUrl) attempts.push(direct);
		}
		while (attempts.length < 1 + retries && pool.length > 1) {
			const source = nextSource(pool, cursor, used);
			if (!source) break;
			const url = input.shardUrl(source.template);
			if (!url) continue;
			attempts.push({
				kind: "shard",
				template: source.template,
				url
			});
		}
		return attempts;
	}
	function summarize(items) {
		let done = 0;
		let saved = 0;
		let failed = 0;
		let running = 0;
		let pending = 0;
		let bytes = 0;
		let totalBytes = 0;
		for (const item of items) {
			if (item.status === "done") {
				done++;
				bytes += item.total || item.size;
			} else if (item.status === "saved") saved++;
			else if (item.status === "failed") {
				failed++;
				bytes += item.loaded;
			} else if (item.status === "loading") {
				running++;
				bytes += item.loaded;
			} else pending++;
			totalBytes += item.total || item.size;
		}
		return {
			total: items.length,
			done,
			saved,
			failed,
			running,
			pending,
			bytes,
			totalBytes
		};
	}
	function createSpeedMeter(windowMs = 1500) {
		const samples = [];
		return {
			push(bytes, at = Date.now()) {
				samples.push({
					at,
					bytes
				});
				const min = at - windowMs;
				while (samples.length > 2 && samples[0].at < min) samples.shift();
			},
			value() {
				if (samples.length < 2) return 0;
				const first = samples[0];
				const last = samples[samples.length - 1];
				const dt = (last.at - first.at) / 1e3;
				if (dt <= 0) return 0;
				return Math.max(0, Math.round((last.bytes - first.bytes) / dt));
			}
		};
	}
	async function runPool(items, concurrency, worker, stopped) {
		let index = 0;
		const runners = Array.from({ length: Math.min(Math.max(1, concurrency), items.length) }, (_, workerIndex) => {
			return new Promise((resolve) => {
				setTimeout(() => {
					(async () => {
						while (!stopped()) {
							const current = index++;
							if (current >= items.length) break;
							await worker(items[current]);
						}
						resolve();
					})();
				}, workerIndex * 20);
			});
		});
		await Promise.all(runners);
	}
	var CONCURRENCY = 4;
	var RETRIES = 2;
	var dirJob = (0, vue.reactive)({
		sheet: false,
		phase: "closed",
		dir: null,
		title: "",
		root: "",
		items: [],
		skipped: [],
		via: "api",
		truncated: false,
		note: "",
		pool: [],
		route: "direct",
		error: "",
		loadedBytes: 0,
		totalBytes: 0,
		speed: 0,
		saved: false,
		checking: false,
		singleBusy: false,
		counts: {
			total: 0,
			done: 0,
			saved: 0,
			failed: 0,
			pending: 0,
			running: 0
		}
	});
	var buffers = new Map();
	var handles = new Set();
	var sourceUrl = new Map();
	var live = new Map();
	var meter = createSpeedMeter();
	var paused = true;
	var cancelledRun = false;
	var loadToken = 0;
	var raf = 0;
	var doneBytes = 0;
	var totalsDirty = true;
	function message(error) {
		return String(error?.message || error);
	}
	function findItem(id) {
		return dirJob.items.find((item) => item.id === id);
	}
	function sameDir(left, right) {
		if (!left) return false;
		return left.owner === right.owner && left.repo === right.repo && (left.ref || "") === (right.ref || "") && (left.dirPath || "") === (right.dirPath || "");
	}
	function buildPool(dir, firstPath) {
		const file = firstPath ? fileTargetOf(dir, firstPath) : null;
		return sortByLatency(availableSources("dir", dir).filter((item) => item.mode === "download")).filter((item) => !file || buildUrl(item.url, file) !== "");
	}
	function resetState() {
		buffers.clear();
		live.clear();
		handles.clear();
		sourceUrl.clear();
		doneBytes = 0;
		totalsDirty = true;
		dirJob.items = [];
		dirJob.skipped = [];
		dirJob.pool = [];
		dirJob.loadedBytes = 0;
		dirJob.totalBytes = 0;
		dirJob.speed = 0;
		dirJob.saved = false;
		dirJob.note = "";
		dirJob.truncated = false;
		meter = createSpeedMeter();
	}
	function updateTotals() {
		if (!totalsDirty) return;
		totalsDirty = false;
		let total = 0;
		for (const item of dirJob.items) {
			if (item.status === "saved") continue;
			total += item.total || item.size;
		}
		dirJob.totalBytes = total;
	}
	function refreshCounts() {
		const counts = {
			total: dirJob.items.length,
			done: 0,
			saved: 0,
			failed: 0,
			pending: 0,
			running: 0
		};
		for (const item of dirJob.items) if (item.status === "done") counts.done++;
		else if (item.status === "saved") counts.saved++;
		else if (item.status === "failed") counts.failed++;
		else if (item.status === "loading") counts.running++;
		else counts.pending++;
		dirJob.counts = counts;
		totalsDirty = true;
	}
	function flush() {
		if (raf) {
			cancelAnimationFrame(raf);
			raf = 0;
		}
		let liveBytes = 0;
		for (const [id, value] of live) {
			const item = findItem(id);
			if (!item || item.status !== "loading") {
				live.delete(id);
				continue;
			}
			item.loaded = value.loaded;
			if (value.total > 0 && item.total !== value.total) {
				item.total = value.total;
				totalsDirty = true;
			}
			liveBytes += value.loaded;
		}
		updateTotals();
		dirJob.loadedBytes = Math.min(doneBytes + liveBytes, dirJob.totalBytes || doneBytes + liveBytes);
		meter.push(dirJob.loadedBytes);
		dirJob.speed = dirJob.phase === "running" ? meter.value() : 0;
	}
	function scheduleFlush() {
		if (raf) return;
		raf = requestAnimationFrame(() => {
			raf = 0;
			flush();
		});
	}
	function queueProgress(item, loaded, total) {
		live.set(item.id, {
			loaded,
			total
		});
		if (total > 0 && item.total !== total) {
			item.total = total;
			totalsDirty = true;
		}
		scheduleFlush();
	}
	function applyRoute() {
		const cursor = { index: 0 };
		for (const item of dirJob.items) item.route = dirJob.route;
		assignShard(dirJob.items, dirJob.pool, cursor);
	}
	async function reload(dir, preferred) {
		const token = ++loadToken;
		dirJob.phase = "loading";
		dirJob.error = "";
		try {
			const result = await loadDirFiles(dir, { onProgress: (text) => {
				if (token === loadToken) dirJob.note = text;
			} });
			if (token !== loadToken) return;
			resetState();
			dirJob.items = createDirItems(result.files);
			dirJob.skipped = result.skipped;
			dirJob.via = result.via;
			dirJob.truncated = result.truncated;
			dirJob.note = result.note || "";
			dirJob.pool = buildPool(dir, result.files[0]?.path || "");
			dirJob.pool.forEach((item) => sourceUrl.set(item.template, item.url));
			dirJob.route = preferred === "shard" && dirJob.pool.length ? "shard" : "direct";
			applyRoute();
			totalsDirty = true;
			updateTotals();
			refreshCounts();
			dirJob.phase = "ready";
		} catch (error) {
			if (token !== loadToken) return;
			dirJob.error = message(error);
			dirJob.phase = "error";
		}
	}
	function openDirDownload(dir, preferred = "direct") {
		if (!dir) return;
		(0, _hutolu_core.openPanel)();
		dirJob.sheet = true;
		ensureJob(dir, preferred);
	}
	function prepareDirDownload(dir) {
		if (!dir) return;
		if (dirJob.phase === "running" && !sameDir(dirJob.dir, dir)) return;
		ensureJob(dir, "shard");
	}
	function ensureJob(dir, preferred) {
		if (sameDir(dirJob.dir, dir) && (dirJob.phase === "ready" || dirJob.phase === "running" || dirJob.phase === "done")) return;
		dirJob.dir = dir;
		dirJob.title = dir.filename || dir.dirPath || dir.repo;
		dirJob.root = zipRootName(dir.dirPath, dir.repo);
		reload(dir, preferred);
	}
	function reloadDirFiles() {
		if (dirJob.dir) reload(dirJob.dir, dirJob.route);
	}
	function closeDirSheet() {
		dirJob.sheet = false;
		if (dirJob.phase === "running") (0, _hutolu_core.showToast)("下载在后台继续，完成后会自动保存", "info");
	}
	function setGlobalRoute(route) {
		if (route === "shard" && !dirJob.pool.length) return;
		if (dirJob.phase !== "ready" && dirJob.phase !== "done") return;
		dirJob.route = route;
		const pending = dirJob.items.filter((item) => item.status === "pending" || item.status === "failed");
		const cursor = { index: 0 };
		for (const item of pending) item.route = route;
		assignShard(pending, dirJob.pool, cursor);
	}
	function setItemRoute(id, route) {
		const item = findItem(id);
		if (!item || item.status === "loading") return;
		if (route === "shard" && !dirJob.pool.length) return;
		item.route = route;
		if (route === "shard") assignShard([item], dirJob.pool, { index: 0 });
		else item.assigned = "";
	}
	function useSource(id, template) {
		const item = findItem(id);
		if (!item || item.status === "loading") return;
		if (!dirJob.pool.some((source) => source.template === template)) return;
		item.route = "shard";
		item.assigned = template;
		item.template = "";
	}
	async function downloadItem(item, cursor) {
		if (paused || !dirJob.dir) return;
		item.status = "loading";
		refreshCounts();
		item.error = "";
		item.loaded = 0;
		if (!item.total) item.total = item.size;
		const direct = fileTargetOf(dirJob.dir, item.path)?.url || "";
		const attempts = planAttempts({
			item,
			pool: dirJob.pool,
			cursor,
			retries: RETRIES,
			directUrl: direct,
			shardUrl: (template) => {
				const templateUrl = sourceUrl.get(template) || "";
				const target = fileTargetOf(dirJob.dir, item.path);
				return templateUrl && target ? buildUrl(templateUrl, target) : "";
			},
			exclude: item.template ? [item.template] : []
		});
		for (const attempt of attempts) {
			if (paused) break;
			if (!attempt.url) continue;
			item.attempts++;
			item.template = attempt.template;
			try {
				const result = await (0, _hutolu_core.requestBinaryWithHeaders)(attempt.url, (loaded, total) => queueProgress(item, loaded, total), (handle) => handles.add(handle));
				const invalid = payloadError({
					expected: item.size,
					actual: result.buffer.byteLength,
					name: item.path,
					contentType: (0, _hutolu_core.responseHeader)(result.headers, "content-type"),
					contentLength: Number((0, _hutolu_core.responseHeader)(result.headers, "content-length")) || 0
				});
				if (invalid) throw new Error(invalid);
				const buffer = result.buffer;
				buffers.set(item.id, buffer);
				live.delete(item.id);
				doneBytes += buffer.byteLength;
				item.status = "done";
				item.loaded = buffer.byteLength;
				item.total = buffer.byteLength || item.total;
				item.error = "";
				refreshCounts();
				flush();
				return;
			} catch (error) {
				item.error = message(error);
			}
		}
		live.delete(item.id);
		item.total = item.size;
		item.status = paused ? "pending" : "failed";
		refreshCounts();
		flush();
	}
	async function finishRun() {
		const summary = summarize(dirJob.items);
		dirJob.phase = "done";
		dirJob.speed = 0;
		if (cancelledRun) return;
		if (!summary.failed && summary.done) await saveDirZip(true);
		else if (summary.failed) (0, _hutolu_core.showToast)("目录下载完成，" + summary.failed + " 个文件失败", "warning");
	}
	async function runItems(items) {
		if (dirJob.phase === "running" || dirJob.singleBusy || !items.length) return;
		paused = false;
		cancelledRun = false;
		dirJob.saved = false;
		dirJob.error = "";
		dirJob.phase = "running";
		handles.clear();
		live.clear();
		meter = createSpeedMeter();
		dirJob.speed = 0;
		totalsDirty = true;
		updateTotals();
		let processed = 0;
		(0, _hutolu_core.beginProgress)({
			title: "正在下载目录…",
			total: items.length,
			cancelable: true,
			cancelText: "停止下载",
			onCancel: () => cancelDirDownload()
		});
		const cursor = { index: 0 };
		try {
			await runPool(items, CONCURRENCY, async (item) => {
				await downloadItem(item, cursor);
				processed++;
				(0, _hutolu_core.updateProgress)(processed);
			}, () => paused);
		} finally {
			paused = true;
			flush();
			(0, _hutolu_core.endProgress)();
			await finishRun();
		}
	}
	async function startDirDownload() {
		if (dirJob.phase !== "ready" && dirJob.phase !== "done") return;
		if (dirJob.singleBusy) return;
		const items = dirJob.items.filter((item) => !buffers.has(item.id));
		if (!items.length) {
			await saveDirZip();
			return;
		}
		await runItems(items);
	}
	async function retryFailed() {
		if (dirJob.phase === "running") return;
		const items = dirJob.items.filter((item) => item.status === "failed");
		items.forEach((item) => {
			item.status = "pending";
			item.error = "";
		});
		refreshCounts();
		await runItems(items);
	}
	function toggleDirDownload() {
		if (dirJob.phase === "running") {
			cancelDirDownload();
			return;
		}
		startDirDownload();
	}
	var dirCustom = (0, vue.reactive)({
		id: "",
		query: ""
	});
	function openCustom(id) {
		if (!findItem(id)) return;
		dirCustom.id = id;
		dirCustom.query = "";
		dirJob.sheet = true;
	}
	function closeCustom() {
		dirCustom.id = "";
		dirCustom.query = "";
		dirJob.sheet = false;
	}
	function bindCustomSource(template) {
		const id = dirCustom.id;
		if (!id) return;
		useSource(id, template);
		closeCustom();
	}
	function bindCustomDirect() {
		const id = dirCustom.id;
		if (!id) return;
		setItemRoute(id, "direct");
		closeCustom();
	}
	async function downloadSingle(id) {
		if (dirJob.phase === "running" || dirJob.singleBusy || !dirJob.dir) return;
		const item = findItem(id);
		if (!item || item.status === "loading") return;
		const dir = dirJob.dir;
		const target = fileTargetOf(dir, item.path);
		if (!target) {
			(0, _hutolu_core.showToast)("路径无效", "error");
			return;
		}
		const name = item.path.split("/").pop() || "download";
		const attempts = planAttempts({
			item,
			pool: dirJob.pool,
			cursor: { index: 0 },
			retries: RETRIES,
			directUrl: target.url,
			shardUrl: (template) => {
				const templateUrl = sourceUrl.get(template) || "";
				return templateUrl ? buildUrl(templateUrl, target) : "";
			},
			exclude: []
		});
		dirJob.singleBusy = true;
		item.status = "loading";
		item.error = "";
		item.loaded = 0;
		if (!item.total) item.total = item.size;
		refreshCounts();
		flush();
		try {
			for (const attempt of attempts) {
				if (!attempt.url) continue;
				item.attempts++;
				item.template = attempt.template;
				try {
					if (await downloadVerified(attempt.url, name, item.size, (loaded, total) => queueProgress(item, loaded, total)) === "cancelled") {
						live.delete(item.id);
						item.status = "pending";
						item.loaded = 0;
						item.total = item.size;
						item.error = "";
						refreshCounts();
						flush();
						(0, _hutolu_core.showToast)("已停止下载", "info");
						return;
					}
					live.delete(item.id);
					item.status = buffers.has(item.id) ? "done" : "saved";
					item.error = "";
					refreshCounts();
					flush();
					(0, _hutolu_core.showToast)("已保存 " + name, "success");
					return;
				} catch (error) {
					live.delete(item.id);
					item.error = message(error);
				}
			}
			item.total = item.size;
			item.status = "failed";
			refreshCounts();
			flush();
			(0, _hutolu_core.showToast)("下载失败：" + item.error, "error");
		} finally {
			dirJob.singleBusy = false;
		}
	}
	var DIRECT_SOURCE = {
		title: "直连",
		host: "github.com",
		url: "<file.url>",
		disabled: false,
		type: ["file"],
		template: "direct",
		mode: "download",
		tags: ["file"],
		custom: false,
		removed: false
	};
	async function testIncompleteFiles() {
		if (dirJob.checking || !dirJob.dir) return;
		const dir = dirJob.dir;
		const items = dirJob.items.filter((item) => item.status === "failed" || item.status === "pending");
		if (!items.length) return;
		dirJob.checking = true;
		items.forEach((item) => {
			item.checkState = "testing";
			item.checkText = "";
		});
		try {
			await runPool(items, 6, async (item) => {
				const target = fileTargetOf(dir, item.path);
				if (!target) {
					item.checkState = "fail";
					item.checkText = "路径无效";
					return;
				}
				const source = item.route === "shard" ? dirJob.pool.find((entry) => entry.template === item.assigned) || dirJob.pool[0] : DIRECT_SOURCE;
				if (!source) {
					item.checkState = "fail";
					item.checkText = "没有可用加速源";
					return;
				}
				const value = await measureLatency(source, target);
				if (value === "timeout") {
					item.checkState = "fail";
					item.checkText = "超时";
				} else if (value === "error") {
					item.checkState = "fail";
					item.checkText = "失败";
				} else {
					item.checkState = "ok";
					item.checkText = typeof value === "number" ? value + " ms" : "可用";
				}
			}, () => false);
		} finally {
			dirJob.checking = false;
		}
	}
	function cancelDirDownload() {
		if (dirJob.phase !== "running") return;
		paused = true;
		cancelledRun = true;
		handles.forEach((handle) => {
			try {
				handle.abort?.();
			} catch {}
		});
		handles.clear();
		live.clear();
		dirJob.items.forEach((item) => {
			if (item.status === "loading") item.status = "pending";
		});
		refreshCounts();
		dirJob.speed = 0;
		dirJob.phase = "done";
		flush();
		(0, _hutolu_core.showToast)("已停止目录下载", "info");
	}
	var zipSaving = false;
	async function saveDirZip(silent = false) {
		if (zipSaving) return;
		const done = dirJob.items.filter((item) => item.status === "done" && buffers.has(item.id));
		if (!done.length) {
			if (!silent) (0, _hutolu_core.showToast)("没有可打包的文件，先点「开始下载」", "warning");
			return;
		}
		const filename = dirJob.root + "-" + zipStamp() + ".zip";
		zipSaving = true;
		try {
			const entries = done.map((item) => ({
				name: entryName(dirJob.root, item.path),
				data: buffers.get(item.id)
			}));
			const blob = await _hutolu_core.zip.createBlob(entries);
			if (!await (0, _hutolu_core.saveBlobByManager)(blob, filename)) _hutolu_core.zip.save(blob, filename);
			dirJob.saved = true;
			if (!silent) {
				const lone = dirJob.items.filter((item) => item.status === "saved").length;
				if (lone) (0, _hutolu_core.showToast)("已保存 " + filename + "，另有 " + lone + " 个单独下载的文件未入包（点「开始下载」补齐）", "warning");
				else (0, _hutolu_core.showToast)("已保存 " + filename, "success");
			}
		} catch (error) {
			(0, _hutolu_core.showToast)("打包失败：" + message(error), "error");
		} finally {
			zipSaving = false;
		}
	}
	async function saveArchiveFallback() {
		const dir = dirJob.dir;
		if (!dir) return;
		let cancelled = false;
		let handle = null;
		(0, _hutolu_core.beginProgress)({
			title: "正在打包目录…",
			cancelable: true,
			cancelText: "停止打包",
			onCancel: () => {
				cancelled = true;
				try {
					handle?.abort?.();
				} catch {}
			}
		});
		try {
			const buffer = await (0, _hutolu_core.requestBinary)(dir.url, void 0, (itemHandle) => {
				handle = itemHandle;
			});
			const bytes = _hutolu_core.zip.subset(buffer, dir.dirPath);
			const name = /\.zip$/i.test(dir.filename) ? dir.filename : (dir.filename || "archive") + ".zip";
			if (!await (0, _hutolu_core.saveBlobByManager)(bytes, name)) _hutolu_core.zip.save(bytes, name);
			(0, _hutolu_core.showToast)("目录打包完成", "success");
		} catch (error) {
			if (!cancelled) (0, _hutolu_core.showToast)("目录下载失败：" + message(error), "error");
		} finally {
			(0, _hutolu_core.endProgress)();
		}
	}
	var _hoisted_1$27 = { class: "d-flex align-center ga-1" };
	var _hoisted_2$20 = {
		key: 0,
		class: "htl-spinner"
	};
	var DirFileActions_default = (0, vue.defineComponent)({
		__name: "DirFileActions",
		props: { item: {} },
		setup(__props) {
			const props = __props;
			const busy = (0, vue.computed)(() => dirJob.phase === "running" || dirJob.singleBusy || props.item.status === "loading");
			const percent = (0, vue.computed)(() => {
				const total = props.item.total || props.item.size;
				if (!total) return 0;
				return Math.min(100, Math.round(props.item.loaded / total * 100));
			});
			function openCustom$1() {
				openCustom(props.item.id);
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$27, [
					props.item.checkState === "testing" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("span", _hoisted_2$20)) : props.item.checkState === "ok" || props.item.checkState === "fail" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
						key: 1,
						text: "该文件的可下载性测速结果",
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: checkProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							variant: "tonal",
							color: props.item.checkState === "ok" ? "success" : "error"
						}, checkProps), {
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(props.item.checkText), 1)]),
							_: 1
						}, 16, ["color"])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					props.item.status === "loading" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 2,
						variant: "tonal",
						color: "primary"
					}, {
						prepend: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createElementVNode)("span", { class: "htl-spinner" }, null, -1)])]),
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)(" " + (0, vue.toDisplayString)(percent.value) + "% ", 1)]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					props.item.status === "saved" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
						key: 3,
						text: "已单独保存到本地，不在压缩包内；点「开始下载」会重新取回并入包",
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: savedProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							variant: "tonal",
							color: "info"
						}, savedProps), {
							default: (0, vue.withCtx)(() => [..._cache[6] || (_cache[6] = [(0, vue.createTextVNode)("已单独", -1)])]),
							_: 1
						}, 16)]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					props.item.status === "failed" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
						key: 4,
						text: "重试该文件",
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: retryProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							variant: "tonal",
							color: "error"
						}, retryProps, { onClick: _cache[0] || (_cache[0] = (0, vue.withModifiers)(($event) => (0, vue.unref)(downloadSingle)(props.item.id), ["stop"])) }), {
							default: (0, vue.withCtx)(() => [..._cache[7] || (_cache[7] = [(0, vue.createTextVNode)(" 重试 ", -1)])]),
							_: 1
						}, 16)]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
						text: "文件操作",
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: menuTipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VMenu), {
							location: "bottom end",
							"close-on-content-click": true
						}, {
							activator: (0, vue.withCtx)(({ props: menuProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								icon: (0, vue.unref)(mdiDotsHorizontal),
								size: "small",
								density: "comfortable",
								"aria-label": "文件操作"
							}, {
								...menuProps,
								...menuTipProps
							}, { onClick: _cache[1] || (_cache[1] = (0, vue.withModifiers)(() => {}, ["stop"])) }), null, 16, ["icon"])]),
							default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), {
								density: "compact",
								class: "htl-dir-menu",
								"max-height": "420"
							}, {
								default: (0, vue.withCtx)(() => [
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										"prepend-icon": (0, vue.unref)(mdiDownload),
										disabled: busy.value,
										onClick: _cache[2] || (_cache[2] = ($event) => (0, vue.unref)(downloadSingle)(props.item.id))
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
											default: (0, vue.withCtx)(() => [props.item.status === "failed" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 0 }, [(0, vue.createTextVNode)("重试下载")], 64)) : props.item.status === "done" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 1 }, [(0, vue.createTextVNode)("重新下载（已入包）")], 64)) : props.item.status === "saved" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 2 }, [(0, vue.createTextVNode)("重新下载（已单独保存）")], 64)) : ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 3 }, [(0, vue.createTextVNode)("立即下载")], 64))]),
											_: 1
										})]),
										_: 1
									}, 8, ["prepend-icon", "disabled"]),
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VDivider), { class: "my-1" }),
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										title: "直连",
										"prepend-icon": (0, vue.unref)(mdiLinkVariant),
										active: props.item.route === "direct",
										color: "primary",
										disabled: busy.value,
										onClick: _cache[3] || (_cache[3] = ($event) => (0, vue.unref)(setItemRoute)(props.item.id, "direct"))
									}, null, 8, [
										"prepend-icon",
										"active",
										"disabled"
									]),
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										title: "自动分流",
										"prepend-icon": (0, vue.unref)(mdiCloudDownload),
										active: props.item.route === "shard",
										color: "primary",
										disabled: busy.value || !(0, vue.unref)(dirJob).pool.length,
										onClick: _cache[4] || (_cache[4] = ($event) => (0, vue.unref)(setItemRoute)(props.item.id, "shard"))
									}, null, 8, [
										"prepend-icon",
										"active",
										"disabled"
									]),
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VDivider), { class: "my-1" }),
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										"prepend-icon": (0, vue.unref)(mdiOpenInNew),
										"aria-label": "自定义加速 " + props.item.path,
										disabled: busy.value,
										onClick: openCustom$1
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
											default: (0, vue.withCtx)(() => [..._cache[8] || (_cache[8] = [(0, vue.createTextVNode)("自定义加速…", -1)])]),
											_: 1
										})]),
										_: 1
									}, 8, [
										"prepend-icon",
										"aria-label",
										"disabled"
									])
								]),
								_: 1
							})]),
							_: 2
						}, 1024)]),
						_: 1
					})
				]);
			};
		}
	});
	var DirFileRow_default = (0, vue.defineComponent)({
		__name: "DirFileRow",
		props: { item: {} },
		setup(__props) {
			const props = __props;
			const busy = (0, vue.computed)(() => dirJob.phase === "running" || dirJob.singleBusy || props.item.status === "loading");
			const icon = (0, vue.computed)(() => {
				if (props.item.status === "done") return mdiCheckCircle;
				if (props.item.status === "failed") return mdiAlertCircle;
				if (props.item.status === "saved") return mdiDownload;
				return mdiFileDocumentOutline;
			});
			const iconColor = (0, vue.computed)(() => {
				if (props.item.status === "done") return "success";
				if (props.item.status === "failed") return "error";
				if (props.item.status === "saved") return "info";
				if (props.item.status === "loading") return "primary";
			});
			const subLine = (0, vue.computed)(() => {
				const item = props.item;
				const size = item.total || item.size;
				const parts = [];
				if (size) parts.push((0, _hutolu_core.formatSize)(size));
				if (item.status === "failed") parts.push(failureKind(item.error));
				else if (item.status === "saved") parts.push("已单独保存 · 未进压缩包");
				else if (item.route === "shard") parts.push(templateTitle(item.template || item.assigned));
				else parts.push("直连");
				return parts.join(" · ");
			});
			const rowHint = (0, vue.computed)(() => {
				const item = props.item;
				if (item.status === "loading" || dirJob.phase === "running") return "";
				if (item.status === "failed") return "点击重试下载" + (item.error ? " · " + item.error : "");
				if (item.status === "pending") return "点击下载该文件";
				if (item.status === "saved") return "已单独保存，未进压缩包；点击可重新下载";
				return "已入包；点击可重新下载";
			});
			function templateTitle(template) {
				if (!template) return "分流";
				return dirJob.pool.find((source) => source.template === template)?.title || "分流";
			}
			function onRowClick() {
				if (!busy.value) downloadSingle(props.item.id);
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
					text: rowHint.value || void 0,
					disabled: !rowHint.value,
					location: "top",
					"content-class": "htl-tooltip",
					"open-delay": "400"
				}, {
					activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), (0, vue.mergeProps)(tipProps, {
						lines: "one",
						onClick: onRowClick
					}), {
						prepend: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), {
							icon: icon.value,
							color: iconColor.value
						}, null, 8, ["icon", "color"])]),
						append: (0, vue.withCtx)(() => [(0, vue.createVNode)(DirFileActions_default, { item: props.item }, null, 8, ["item"])]),
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(props.item.path), 1)]),
							_: 1
						}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemSubtitle), null, {
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(subLine.value), 1)]),
							_: 1
						})]),
						_: 1
					}, 16)]),
					_: 1
				}, 8, ["text", "disabled"]);
			};
		}
	});
	var _hoisted_1$26 = { class: "d-flex ga-2" };
	var DownloadActions_default = (0, vue.defineComponent)({
		__name: "DownloadActions",
		setup(__props) {
			const counts = (0, vue.computed)(() => dirJob.counts);
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$26, [(0, vue.unref)(dirJob).phase === "ready" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBtn), {
					key: 0,
					block: "",
					color: "primary",
					"prepend-icon": (0, vue.unref)(mdiFolderDownloadOutline),
					disabled: (0, vue.unref)(dirJob).singleBusy,
					onClick: (0, vue.unref)(startDirDownload)
				}, {
					default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)(" 开始下载 ", -1)])]),
					_: 1
				}, 8, [
					"prepend-icon",
					"disabled",
					"onClick"
				])) : (0, vue.unref)(dirJob).phase === "running" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 1 }, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
					class: "flex-grow-1",
					variant: "tonal",
					color: "error",
					"prepend-icon": (0, vue.unref)(mdiStop),
					onClick: (0, vue.unref)(cancelDirDownload)
				}, {
					default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)(" 停止 ", -1)])]),
					_: 1
				}, 8, ["prepend-icon", "onClick"]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
					class: "flex-grow-1",
					variant: "tonal",
					onClick: (0, vue.unref)(closeDirSheet)
				}, {
					default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)("后台运行", -1)])]),
					_: 1
				}, 8, ["onClick"])], 64)) : (0, vue.unref)(dirJob).phase === "done" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 2 }, [counts.value.failed ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBtn), {
					key: 0,
					variant: "tonal",
					color: "warning",
					"prepend-icon": (0, vue.unref)(mdiRefresh),
					onClick: (0, vue.unref)(retryFailed)
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)(" 重试失败项（" + (0, vue.toDisplayString)(counts.value.failed) + "） ", 1)]),
					_: 1
				}, 8, ["prepend-icon", "onClick"])) : (0, vue.createCommentVNode)("", true), counts.value.done ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBtn), {
					key: 1,
					color: "primary",
					"prepend-icon": (0, vue.unref)(mdiDownload),
					onClick: _cache[0] || (_cache[0] = ($event) => (0, vue.unref)(saveDirZip)())
				}, {
					default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)(" 保存已下载 ", -1)])]),
					_: 1
				}, 8, ["prepend-icon"])) : (0, vue.createCommentVNode)("", true)], 64)) : (0, vue.createCommentVNode)("", true), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
					variant: "text",
					onClick: (0, vue.unref)(closeDirSheet)
				}, {
					default: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createTextVNode)("关闭", -1)])]),
					_: 1
				}, 8, ["onClick"])]);
			};
		}
	});
	var _hoisted_1$25 = {
		key: 0,
		class: "d-flex flex-column ga-1"
	};
	var _hoisted_2$19 = { class: "d-flex justify-space-between text-caption text-medium-emphasis" };
	var DownloadProgress_default = (0, vue.defineComponent)({
		__name: "DownloadProgress",
		setup(__props) {
			const counts = (0, vue.computed)(() => dirJob.counts);
			const percent = (0, vue.computed)(() => {
				if (!dirJob.totalBytes) return 0;
				return Math.min(100, Math.round(dirJob.loadedBytes / dirJob.totalBytes * 100));
			});
			const bytesLine = (0, vue.computed)(() => {
				const loaded = (0, _hutolu_core.formatSize)(dirJob.loadedBytes);
				const total = dirJob.totalBytes ? " / " + (0, _hutolu_core.formatSize)(dirJob.totalBytes) : "";
				if (dirJob.phase !== "running") return loaded + total;
				const speed = dirJob.speed ? " · " + (0, _hutolu_core.formatSize)(dirJob.speed) + "/s" : "";
				const remain = dirJob.speed && dirJob.totalBytes ? " · 剩余 " + etaText(Math.max(0, dirJob.totalBytes - dirJob.loadedBytes) / dirJob.speed) : "";
				return loaded + total + speed + remain;
			});
			function etaText(seconds) {
				const total = Math.max(0, Math.round(seconds));
				const minutes = Math.floor(total / 60);
				const rest = total % 60;
				return minutes ? minutes + "分" + String(rest).padStart(2, "0") + "秒" : rest + "秒";
			}
			return (_ctx, _cache) => {
				return (0, vue.unref)(dirJob).phase === "running" || (0, vue.unref)(dirJob).phase === "done" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$25, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VProgressLinear), {
					"model-value": percent.value,
					indeterminate: !(0, vue.unref)(dirJob).totalBytes,
					height: "6",
					rounded: "",
					color: counts.value.failed ? "warning" : "primary"
				}, null, 8, [
					"model-value",
					"indeterminate",
					"color"
				]), (0, vue.createElementVNode)("div", _hoisted_2$19, [(0, vue.createElementVNode)("span", null, [
					(0, vue.createTextVNode)(" 完成 " + (0, vue.toDisplayString)(counts.value.done) + "/" + (0, vue.toDisplayString)(counts.value.total), 1),
					counts.value.saved ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 0 }, [(0, vue.createTextVNode)(" · 已单独 " + (0, vue.toDisplayString)(counts.value.saved), 1)], 64)) : (0, vue.createCommentVNode)("", true),
					counts.value.failed ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 1 }, [(0, vue.createTextVNode)(" · 失败 " + (0, vue.toDisplayString)(counts.value.failed), 1)], 64)) : (0, vue.createCommentVNode)("", true)
				]), (0, vue.createElementVNode)("span", null, (0, vue.toDisplayString)(bytesLine.value), 1)])])) : (0, vue.createCommentVNode)("", true);
			};
		}
	});
	var FAST_MS = 800;
	function latencyColor(value) {
		if (value == null) return void 0;
		if (_hutolu_core.latency.isFailed(value)) return "error";
		if (value === "ok") return "success";
		return typeof value === "number" && value <= FAST_MS ? "success" : "primary";
	}
	var _hoisted_1$24 = { class: "d-flex align-center ga-1" };
	var AccelRow_default = (0, vue.defineComponent)({
		__name: "AccelRow",
		props: {
			item: {},
			latency: {},
			testingMap: {},
			hasTarget: { type: Boolean },
			noIcon: { type: Boolean }
		},
		emits: [
			"open",
			"test",
			"disable"
		],
		setup(__props, { emit: __emit }) {
			const props = __props;
			const emit = __emit;
			const value = (0, vue.computed)(() => props.latency[props.item.template]);
			const testing = (0, vue.computed)(() => !!props.testingMap[props.item.template]);
			const failed = (0, vue.computed)(() => _hutolu_core.latency.isFailed(value.value));
			const hint = (0, vue.computed)(() => {
				if (!props.hasTarget) return "请先在信息页解析链接";
				if (testing.value) return "正在测速…";
				return value.value != null ? "点击重新测速" : "点击测速";
			});
			const text = (0, vue.computed)(() => value.value != null ? _hutolu_core.latency.format(value.value) : "测速");
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
					lines: "one",
					"prepend-icon": props.noIcon ? void 0 : __props.item.mode === "redirect" ? (0, vue.unref)(mdiLinkVariant) : (0, vue.unref)(mdiDownload),
					onClick: _cache[2] || (_cache[2] = ($event) => emit("open", __props.item))
				}, {
					append: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", _hoisted_1$24, [failed.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
						key: 0,
						text: "禁用该加速源",
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
							icon: (0, vue.unref)(mdiClose),
							color: "error",
							size: "small",
							density: "comfortable",
							"aria-label": "禁用该加速源"
						}, tipProps, { onClick: _cache[0] || (_cache[0] = (0, vue.withModifiers)(($event) => emit("disable", __props.item), ["stop"])) }), null, 16, ["icon"])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
						text: hint.value,
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							variant: "tonal",
							color: (0, vue.unref)(latencyColor)(value.value),
							disabled: !__props.hasTarget || testing.value
						}, tipProps, { onClick: _cache[1] || (_cache[1] = (0, vue.withModifiers)(($event) => emit("test", __props.item), ["stop"])) }), (0, vue.createSlots)({
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)(" " + (0, vue.toDisplayString)(text.value), 1)]),
							_: 2
						}, [testing.value ? {
							name: "prepend",
							fn: (0, vue.withCtx)(() => [_cache[3] || (_cache[3] = (0, vue.createElementVNode)("span", { class: "htl-spinner" }, null, -1))]),
							key: "0"
						} : void 0]), 1040, ["color", "disabled"])]),
						_: 1
					}, 8, ["text"])])]),
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(__props.item.title), 1)]),
						_: 1
					}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemSubtitle), null, {
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(__props.item.template), 1)]),
						_: 1
					})]),
					_: 1
				}, 8, ["prepend-icon"]);
			};
		}
	});
	var _hoisted_1$23 = {
		class: "overflow-y-auto",
		style: { "max-height": "260px" }
	};
	var _hoisted_2$18 = {
		key: 0,
		class: "text-caption text-medium-emphasis"
	};
	var SourcePicker_default = (0, vue.defineComponent)({
		__name: "SourcePicker",
		props: (0, vue.mergeModels)({
			sources: {},
			active: {},
			disabled: { type: Boolean },
			direct: { type: Boolean },
			directActive: { type: Boolean }
		}, {
			"query": { default: "" },
			"queryModifiers": {}
		}),
		emits: (0, vue.mergeModels)(["pick", "direct"], ["update:query"]),
		setup(__props, { emit: __emit }) {
			const props = __props;
			const emit = __emit;
			const query = (0, vue.useModel)(__props, "query");
			const DIRECT_ITEM = {
				title: "官方直连",
				host: "github.com",
				url: "<file.url>",
				disabled: false,
				type: [
					"release",
					"file",
					"dir",
					"repo"
				],
				template: "direct",
				mode: "download",
				tags: [
					"release",
					"file",
					"dir",
					"repo"
				],
				custom: false,
				removed: false
			};
			const keyword = (0, vue.computed)(() => query.value.trim().toLowerCase());
			const showDirect = (0, vue.computed)(() => {
				if (!props.direct) return false;
				if (!keyword.value) return true;
				return "官方直连 直连 github.com".includes(keyword.value);
			});
			const list = (0, vue.computed)(() => {
				const kw = keyword.value;
				return props.sources.filter((source) => {
					if (prefs.disabled.includes(source.template) || prefs.removed.includes(source.template)) return false;
					if (!kw) return true;
					return (source.title + " " + source.host + " " + source.template).toLowerCase().includes(kw);
				});
			});
			function onOpen(item) {
				if (item.template === DIRECT_ITEM.template) emit("direct");
				else emit("pick", item.template);
			}
			function onTest(item) {
				testSource(item);
			}
			function onDisable(item) {
				toggleSource(item, false);
				(0, _hutolu_core.showToast)("已禁用 " + item.title, "info");
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", {
					class: "d-flex flex-column ga-2",
					style: (0, vue.normalizeStyle)(__props.disabled ? "pointer-events: none; opacity: .6" : "")
				}, [
					(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
						modelValue: query.value,
						"onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => query.value = $event),
						class: "htl-field-36",
						variant: "outlined",
						density: "compact",
						rounded: "pill",
						"hide-details": "",
						"prepend-inner-icon": (0, vue.unref)(mdiFilterVariant),
						placeholder: "过滤加速源",
						"aria-label": "过滤加速源",
						autocomplete: "off",
						spellcheck: "false"
					}, null, 8, ["modelValue", "prepend-inner-icon"]),
					(0, vue.createElementVNode)("div", _hoisted_1$23, [showDirect.value ? ((0, vue.openBlock)(), (0, vue.createBlock)(AccelRow_default, {
						key: 0,
						item: DIRECT_ITEM,
						latency: (0, vue.unref)(latency$1),
						"testing-map": (0, vue.unref)(testingMap),
						"has-target": "",
						"no-icon": "",
						class: (0, vue.normalizeClass)(__props.directActive ? "text-primary" : ""),
						onOpen,
						onTest,
						onDisable
					}, null, 8, [
						"latency",
						"testing-map",
						"class"
					])) : (0, vue.createCommentVNode)("", true), ((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(list.value, (source) => {
						return (0, vue.openBlock)(), (0, vue.createBlock)(AccelRow_default, {
							key: source.template,
							item: source,
							latency: (0, vue.unref)(latency$1),
							"testing-map": (0, vue.unref)(testingMap),
							"has-target": "",
							"no-icon": "",
							class: (0, vue.normalizeClass)(source.template === __props.active ? "text-primary" : ""),
							onOpen,
							onTest,
							onDisable
						}, null, 8, [
							"item",
							"latency",
							"testing-map",
							"class"
						]);
					}), 128))]),
					!list.value.length && !showDirect.value ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_2$18, "没有匹配的加速源")) : (0, vue.createCommentVNode)("", true)
				], 4);
			};
		}
	});
	var _hoisted_1$22 = { class: "d-flex align-start ga-2" };
	var _hoisted_2$17 = {
		class: "text-subtitle-1 d-flex align-center ga-2 flex-grow-1",
		style: { "min-width": "0" }
	};
	var _hoisted_3$13 = { class: "text-truncate" };
	var _hoisted_4$9 = { class: "d-flex align-start ga-2" };
	var _hoisted_5$6 = {
		class: "flex-grow-1",
		style: { "min-width": "0" }
	};
	var _hoisted_6$4 = { class: "text-subtitle-1 d-flex align-center ga-2" };
	var _hoisted_7$3 = { class: "text-truncate" };
	var _hoisted_8 = { class: "text-caption text-medium-emphasis" };
	var _hoisted_9 = {
		key: 0,
		class: "d-flex align-center ga-2 py-2 text-caption"
	};
	var _hoisted_10 = {
		key: 1,
		class: "d-flex flex-column ga-2"
	};
	var _hoisted_11 = { class: "text-body-2 text-error" };
	var _hoisted_12 = { class: "d-flex ga-2" };
	var _hoisted_13 = {
		key: 0,
		class: "text-caption text-medium-emphasis"
	};
	var _hoisted_14 = { class: "d-flex align-center ga-2" };
	var _hoisted_15 = { class: "htl-dl-list" };
	var DownloadSheet_default = (0, vue.defineComponent)({
		__name: "DownloadSheet",
		setup(__props) {
			const customName = (0, vue.computed)(() => dirCustom.id.split("/").pop() || dirCustom.id);
			const customItem = (0, vue.computed)(() => dirJob.items.find((entry) => entry.id === dirCustom.id));
			const currentAssigned = (0, vue.computed)(() => customItem.value?.route === "shard" ? customItem.value.assigned : "");
			const currentDirect = (0, vue.computed)(() => customItem.value?.route === "direct");
			const metaLine = (0, vue.computed)(() => {
				const parts = [];
				if (dirJob.phase === "loading" || dirJob.phase === "closed") return "正在读取目录文件…";
				parts.push(dirJob.counts.total + " 个文件");
				if (dirJob.totalBytes) parts.push("总 " + (0, _hutolu_core.formatSize)(dirJob.totalBytes));
				if (dirJob.via === "html") parts.push("页面读取");
				if (dirJob.skipped.length) parts.push("跳过 " + dirJob.skipped.length + " 项");
				return parts.join(" · ");
			});
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBottomSheet), {
					"model-value": (0, vue.unref)(dirJob).sheet,
					"max-height": "82vh",
					contained: "",
					"retain-focus": false,
					persistent: (0, vue.unref)(dirJob).phase === "running",
					"onUpdate:modelValue": _cache[2] || (_cache[2] = (open) => {
						if (!open) (0, vue.unref)(closeDirSheet)();
					})
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VCard), {
						variant: "flat",
						class: "pa-4 d-flex flex-column ga-3"
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.unref)(dirCustom).id ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 0 }, [(0, vue.createElementVNode)("div", _hoisted_1$22, [(0, vue.createElementVNode)("div", _hoisted_2$17, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiFileDocumentOutline) }, null, 8, ["icon"]), (0, vue.createElementVNode)("span", _hoisted_3$13, (0, vue.toDisplayString)(customName.value), 1)]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
							text: "关闭",
							location: "top",
							"content-class": "htl-tooltip",
							"open-delay": "250"
						}, {
							activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								icon: (0, vue.unref)(mdiClose),
								"aria-label": "关闭",
								size: "small",
								density: "comfortable"
							}, tipProps, { onClick: (0, vue.unref)(closeCustom) }), null, 16, ["icon", "onClick"])]),
							_: 1
						})]), (0, vue.createVNode)(SourcePicker_default, {
							query: (0, vue.unref)(dirCustom).query,
							"onUpdate:query": _cache[0] || (_cache[0] = ($event) => (0, vue.unref)(dirCustom).query = $event),
							sources: (0, vue.unref)(dirJob).pool,
							active: currentAssigned.value,
							direct: true,
							"direct-active": currentDirect.value,
							disabled: (0, vue.unref)(dirJob).singleBusy,
							onPick: (0, vue.unref)(bindCustomSource),
							onDirect: (0, vue.unref)(bindCustomDirect)
						}, null, 8, [
							"query",
							"sources",
							"active",
							"direct-active",
							"disabled",
							"onPick",
							"onDirect"
						])], 64)) : ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 1 }, [(0, vue.createElementVNode)("div", _hoisted_4$9, [(0, vue.createElementVNode)("div", _hoisted_5$6, [(0, vue.createElementVNode)("div", _hoisted_6$4, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiFolderDownloadOutline) }, null, 8, ["icon"]), (0, vue.createElementVNode)("span", _hoisted_7$3, (0, vue.toDisplayString)((0, vue.unref)(dirJob).title || "下载目录"), 1)]), (0, vue.createElementVNode)("div", _hoisted_8, (0, vue.toDisplayString)(metaLine.value), 1)]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
							text: "关闭",
							location: "top",
							"content-class": "htl-tooltip",
							"open-delay": "250"
						}, {
							activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								icon: (0, vue.unref)(mdiClose),
								"aria-label": "关闭",
								size: "small",
								density: "comfortable"
							}, tipProps, { onClick: (0, vue.unref)(closeDirSheet) }), null, 16, ["icon", "onClick"])]),
							_: 1
						})]), (0, vue.unref)(dirJob).phase === "loading" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_9, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VProgressCircular), {
							indeterminate: "",
							size: "14",
							width: "2"
						}), (0, vue.createElementVNode)("span", null, (0, vue.toDisplayString)((0, vue.unref)(dirJob).note || "正在读取目录文件…"), 1)])) : (0, vue.unref)(dirJob).phase === "error" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_10, [
							(0, vue.createElementVNode)("div", _hoisted_11, (0, vue.toDisplayString)((0, vue.unref)(dirJob).error), 1),
							_cache[6] || (_cache[6] = (0, vue.createElementVNode)("div", { class: "text-caption text-medium-emphasis" }, "可以重试读取，或用整仓归档提取当前目录。", -1)),
							(0, vue.createElementVNode)("div", _hoisted_12, [
								(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
									variant: "tonal",
									"prepend-icon": (0, vue.unref)(mdiRefresh),
									onClick: (0, vue.unref)(reloadDirFiles)
								}, {
									default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)("重试读取", -1)])]),
									_: 1
								}, 8, ["prepend-icon", "onClick"]),
								(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
									variant: "tonal",
									"prepend-icon": (0, vue.unref)(mdiArchiveArrowDownOutline),
									onClick: (0, vue.unref)(saveArchiveFallback)
								}, {
									default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)(" 整包归档提取 ", -1)])]),
									_: 1
								}, 8, ["prepend-icon", "onClick"]),
								(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
									variant: "text",
									onClick: (0, vue.unref)(closeDirSheet)
								}, {
									default: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createTextVNode)("关闭", -1)])]),
									_: 1
								}, 8, ["onClick"])
							])
						])) : ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 2 }, [
							(0, vue.unref)(dirJob).note ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_13, (0, vue.toDisplayString)((0, vue.unref)(dirJob).note), 1)) : (0, vue.createCommentVNode)("", true),
							(0, vue.createElementVNode)("div", _hoisted_14, [_cache[9] || (_cache[9] = (0, vue.createElementVNode)("span", { class: "text-caption text-medium-emphasis" }, "下载方式", -1)), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtnToggle), {
								"model-value": (0, vue.unref)(dirJob).route,
								mandatory: "",
								variant: "flat",
								density: "compact",
								"aria-label": "下载方式",
								disabled: (0, vue.unref)(dirJob).phase === "running",
								"onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => (0, vue.unref)(setGlobalRoute)($event))
							}, {
								default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
									value: "direct",
									"prepend-icon": (0, vue.unref)(mdiLinkVariant)
								}, {
									default: (0, vue.withCtx)(() => [..._cache[7] || (_cache[7] = [(0, vue.createTextVNode)("直连", -1)])]),
									_: 1
								}, 8, ["prepend-icon"]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
									value: "shard",
									"prepend-icon": (0, vue.unref)(mdiCloudDownload),
									disabled: !(0, vue.unref)(dirJob).pool.length
								}, {
									default: (0, vue.withCtx)(() => [..._cache[8] || (_cache[8] = [(0, vue.createTextVNode)("分流", -1)])]),
									_: 1
								}, 8, ["prepend-icon", "disabled"])]),
								_: 1
							}, 8, ["model-value", "disabled"])]),
							(0, vue.createVNode)(DownloadProgress_default),
							(0, vue.createElementVNode)("div", _hoisted_15, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VVirtualScroll), {
								items: (0, vue.unref)(dirJob).items,
								"item-height": 64,
								height: "300"
							}, {
								default: (0, vue.withCtx)(({ item }) => [(0, vue.createVNode)(DirFileRow_default, { item }, null, 8, ["item"])]),
								_: 1
							}, 8, ["items"])]),
							(0, vue.createVNode)(DownloadActions_default)
						], 64))], 64))]),
						_: 1
					})]),
					_: 1
				}, 8, ["model-value", "persistent"]);
			};
		}
	});
	var icon_default = "<?xml version=\"1.0\" standalone=\"no\"?><!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" \"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\"><svg t=\"1795434036145\" class=\"icon\" viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"13861\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" width=\"64\" height=\"64\"><path d=\"M0 512c0 282.624 229.376 512 512 512s512-229.376 512-512S794.624 0 512 0 0 229.376 0 512z\" fill=\"#333333\" p-id=\"13862\"></path><path d=\"M439.808 772.608c-1.536 9.216-12.288 11.776-20.48 9.728-14.336-3.072-36.352-14.336-49.664-21.504C224.768 680.96 176.128 493.056 263.68 351.744c111.616-179.712 372.736-184.32 490.496-8.704 101.888 152.064 39.424 361.984-129.024 431.616-13.312 5.632-36.864 17.408-40.96-5.12-2.56-31.232 4.096-69.12-1.024-99.84s-7.168-21.504-16.896-34.304-1.024-0.512-1.024-1.536c40.96-3.072 88.064-18.944 111.104-55.296s26.624-82.944 18.432-118.272c-4.608-17.92-13.824-34.816-26.624-48.128 10.24-25.088 6.656-52.736-3.072-77.824-9.728-2.56-19.456 0-28.672 3.072-18.432 6.144-35.328 16.384-52.224 26.624-47.104-12.8-97.792-12.8-145.408 0-17.92-11.264-37.888-22.528-57.856-28.16s-19.456-4.096-22.528-1.536-3.584 9.216-4.096 10.752c-6.656 22.016-7.68 45.056 1.024 66.56-12.288 12.8-21.504 29.184-26.112 46.08-9.216 34.816-2.56 84.48 14.848 115.712s68.608 55.296 111.616 59.904 2.048 0 1.536 1.024-5.12 5.12-6.144 6.656c-7.168 9.728-10.24 20.48-12.288 32.256-17.408 7.168-40.448 11.264-57.856 2.048s-19.968-18.432-29.184-31.232-29.184-27.136-46.592-25.6-10.752 2.56-6.656 9.216 11.264 8.704 17.408 13.824c14.336 12.288 18.944 27.648 26.624 43.52s20.992 24.064 35.84 28.16 40.448 4.096 59.904 1.024v58.368z\" fill=\"#FFFFFF\" p-id=\"13863\"></path></svg>";
	var _hoisted_1$21 = { class: "d-flex align-center ga-2" };
	var AssetCard_default = (0, vue.defineComponent)({
		__name: "AssetCard",
		setup(__props) {
			const assetQuery = (0, vue.ref)("");
			const orderedAssets = (0, vue.computed)(() => {
				const release = currentRelease.value;
				if (!release) return [];
				const recommended = recommendedOf.value;
				const pinned = [];
				if (recommended) pinned.push(recommended);
				for (const item of compatibleOf.value) if (item.name !== recommended?.name) pinned.push(item);
				const pinnedNames = new Set(pinned.map((item) => item.name));
				return [...pinned, ...release.assets.filter((asset) => !pinnedNames.has(asset.name))];
			});
			const assetRows = (0, vue.computed)(() => {
				const query = assetQuery.value.trim().toLowerCase();
				if (!query) return orderedAssets.value;
				return orderedAssets.value.filter((item) => item.name.toLowerCase().includes(query));
			});
			function openAsset(asset) {
				window.open(asset.url, "_blank", "noopener");
			}
			return (_ctx, _cache) => {
				return (0, vue.unref)(currentRelease) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					key: 0,
					class: "pa-3"
				}, {
					default: (0, vue.withCtx)(() => [
						(0, vue.createElementVNode)("div", _hoisted_1$21, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiDownload) }, null, 8, ["icon"]), _cache[1] || (_cache[1] = (0, vue.createElementVNode)("span", { class: "text-subtitle-2 flex-grow-1" }, "资产文件", -1))]),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
							modelValue: assetQuery.value,
							"onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => assetQuery.value = $event),
							class: "mt-2",
							placeholder: "过滤资产文件…",
							"aria-label": "过滤资产文件",
							variant: "outlined",
							"hide-details": "",
							autocomplete: "off",
							spellcheck: "false",
							"prepend-inner-icon": (0, vue.unref)(mdiFilterVariant)
						}, null, 8, ["modelValue", "prepend-inner-icon"]),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), { class: "py-0 mt-1 htl-pick-list" }, {
							default: (0, vue.withCtx)(() => [(0, vue.createVNode)(vue.TransitionGroup, {
								name: "htl-list",
								tag: "div"
							}, {
								default: (0, vue.withCtx)(() => [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(assetRows.value, (asset) => {
									return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
										key: asset.name,
										lines: "one",
										active: (0, vue.unref)(activeAssetName) === asset.name,
										onClick: ($event) => (0, vue.unref)(useAsset)(asset)
									}, {
										append: (0, vue.withCtx)(() => [(0, vue.unref)(recommendedOf)?.name === asset.name ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
											key: 0,
											variant: "tonal",
											color: "primary"
										}, {
											default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)(" 推荐 ", -1)])]),
											_: 1
										})) : (0, vue.createCommentVNode)("", true), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
											class: "ms-1",
											icon: (0, vue.unref)(mdiDownload),
											size: "small",
											density: "comfortable",
											"aria-label": "下载原文件",
											onClick: (0, vue.withModifiers)(($event) => openAsset(asset), ["stop"])
										}, null, 8, ["icon", "onClick"])]),
										default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: "text-truncate" }, {
											default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(asset.name), 1)]),
											_: 2
										}, 1024), asset.size > 0 ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItemSubtitle), { key: 0 }, {
											default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)((0, vue.unref)(_hutolu_core.formatSize)(asset.size)), 1)]),
											_: 2
										}, 1024)) : (0, vue.createCommentVNode)("", true)]),
										_: 2
									}, 1032, ["active", "onClick"]);
								}), 128)), !assetRows.value.length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), { key: "empty" }, {
									default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: "text-caption" }, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)((0, vue.unref)(currentRelease).assets.length ? "无匹配资产" : "暂无资产"), 1)]),
										_: 1
									})]),
									_: 1
								})) : (0, vue.createCommentVNode)("", true)]),
								_: 1
							})]),
							_: 1
						})
					]),
					_: 1
				})) : (0, vue.createCommentVNode)("", true);
			};
		}
	});
	var _hoisted_1$20 = { class: "d-flex align-center ga-2" };
	var _hoisted_2$16 = {
		key: 0,
		class: "d-flex align-center ga-2 py-1 text-caption text-medium-emphasis"
	};
	var _hoisted_3$12 = { class: "text-body-2 htl-wrap-title" };
	var _hoisted_4$8 = {
		class: "text-body-2",
		style: {
			"user-select": "all",
			"overflow-wrap": "anywhere"
		}
	};
	var _hoisted_5$5 = { class: "text-body-2" };
	var _hoisted_6$3 = { class: "text-body-2" };
	var _hoisted_7$2 = {
		key: 2,
		class: "text-caption text-error"
	};
	var CommitCard_default = (0, vue.defineComponent)({
		__name: "CommitCard",
		setup(__props) {
			const commitTime = (0, vue.computed)(() => {
				const info = commitInfo.value;
				if (!info || !info.date) return "—";
				const time = new Date(info.date).getTime();
				return Number.isFinite(time) ? (0, _hutolu_core.formatStamp)(time) : info.date;
			});
			function openCommit() {
				const url = commitInfo.value?.url;
				if (url) window.open(url, "_blank", "noopener");
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VFadeTransition), null, {
					default: (0, vue.withCtx)(() => [(0, vue.unref)(commitPhase) !== "idle" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
						key: 0,
						class: "pa-3 d-flex flex-column ga-2"
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", _hoisted_1$20, [
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiSourceCommit) }, null, 8, ["icon"]),
							_cache[0] || (_cache[0] = (0, vue.createElementVNode)("span", { class: "text-subtitle-2 flex-grow-1" }, "提交信息", -1)),
							(0, vue.unref)(commitPhase) === "ready" && (0, vue.unref)(commitInfo)?.url ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
								key: 0,
								text: "打开提交页",
								location: "top",
								"content-class": "htl-tooltip",
								"open-delay": "250"
							}, {
								activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
									icon: (0, vue.unref)(mdiOpenInNew),
									size: "small",
									density: "comfortable",
									"aria-label": "打开提交页"
								}, tipProps, { onClick: openCommit }), null, 16, ["icon"])]),
								_: 1
							})) : (0, vue.createCommentVNode)("", true)
						]), (0, vue.unref)(commitPhase) === "loading" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_2$16, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VProgressCircular), {
							indeterminate: "",
							size: "12",
							width: "2"
						}), _cache[1] || (_cache[1] = (0, vue.createElementVNode)("span", null, "正在获取提交信息…", -1))])) : (0, vue.unref)(commitPhase) === "ready" && (0, vue.unref)(commitInfo) ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 1 }, [(0, vue.createElementVNode)("div", _hoisted_3$12, (0, vue.toDisplayString)((0, vue.unref)(commitInfo).message), 1), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTable), { density: "compact" }, {
							default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("tbody", null, [
								(0, vue.createElementVNode)("tr", null, [_cache[2] || (_cache[2] = (0, vue.createElementVNode)("th", {
									scope: "row",
									class: "text-left text-caption text-no-wrap text-medium-emphasis",
									style: { "width": "64px" }
								}, "提交 ID", -1)), (0, vue.createElementVNode)("td", null, [(0, vue.createElementVNode)("span", _hoisted_4$8, (0, vue.toDisplayString)((0, vue.unref)(commitInfo).sha), 1)])]),
								(0, vue.createElementVNode)("tr", null, [_cache[3] || (_cache[3] = (0, vue.createElementVNode)("th", {
									scope: "row",
									class: "text-left text-caption text-no-wrap text-medium-emphasis",
									style: { "width": "64px" }
								}, "提交者", -1)), (0, vue.createElementVNode)("td", _hoisted_5$5, (0, vue.toDisplayString)((0, vue.unref)(commitInfo).author || "—"), 1)]),
								(0, vue.createElementVNode)("tr", null, [_cache[4] || (_cache[4] = (0, vue.createElementVNode)("th", {
									scope: "row",
									class: "text-left text-caption text-no-wrap text-medium-emphasis",
									style: { "width": "64px" }
								}, "提交时间", -1)), (0, vue.createElementVNode)("td", _hoisted_6$3, (0, vue.toDisplayString)(commitTime.value), 1)])
							])]),
							_: 1
						})], 64)) : (0, vue.unref)(commitPhase) === "error" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_7$2, " 提交信息获取失败：" + (0, vue.toDisplayString)((0, vue.unref)(commitError)), 1)) : (0, vue.createCommentVNode)("", true)]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true)]),
					_: 1
				});
			};
		}
	});
	var DirEntryRow_default = (0, vue.defineComponent)({
		__name: "DirEntryRow",
		props: {
			entry: {},
			active: { type: Boolean },
			busy: { type: Boolean },
			busyPath: {}
		},
		emits: ["select", "download"],
		setup(__props, { emit: __emit }) {
			const props = __props;
			const emit = __emit;
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
					lines: "one",
					active: props.active,
					onClick: _cache[1] || (_cache[1] = ($event) => emit("select"))
				}, {
					prepend: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), {
						icon: props.entry.type === "directory" ? (0, vue.unref)(mdiFolder) : (0, vue.unref)(mdiFileDocumentOutline),
						color: props.entry.type === "directory" ? "primary" : void 0
					}, null, 8, ["icon", "color"])]),
					append: (0, vue.withCtx)(() => [props.entry.type === "file" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
						key: 0,
						text: "下载 " + props.entry.name,
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
							disabled: props.busy,
							loading: props.busy && props.busyPath === props.entry.path,
							"aria-label": "下载 " + props.entry.name,
							icon: (0, vue.unref)(mdiDownload),
							size: "small",
							density: "comfortable"
						}, tipProps, { onClick: _cache[0] || (_cache[0] = (0, vue.withModifiers)(($event) => emit("download"), ["stop"])) }), null, 16, [
							"disabled",
							"loading",
							"aria-label",
							"icon"
						])]),
						_: 1
					}, 8, ["text"])) : (0, vue.createCommentVNode)("", true)]),
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(props.entry.name), 1)]),
						_: 1
					}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemSubtitle), null, {
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(props.entry.path), 1)]),
						_: 1
					})]),
					_: 1
				}, 8, ["active"]);
			};
		}
	});
	var _hoisted_1$19 = { class: "d-flex align-center flex-wrap ga-3" };
	var _hoisted_2$15 = { class: "d-flex align-center ga-2 text-subtitle-1" };
	var _hoisted_3$11 = {
		key: 0,
		class: "d-flex align-center justify-space-between ga-2 mt-2 text-caption text-medium-emphasis"
	};
	var _hoisted_4$7 = { class: "text-truncate" };
	var _hoisted_5$4 = {
		key: 1,
		class: "d-flex align-center ga-2 py-2 text-caption"
	};
	var _hoisted_6$2 = {
		key: 2,
		class: "d-flex align-center ga-2 py-2 text-caption"
	};
	var _hoisted_7$1 = ["title"];
	var DirCard_default = (0, vue.defineComponent)({
		__name: "DirCard",
		setup(__props) {
			const treeEntries = (0, vue.ref)([]);
			const treePhase = (0, vue.ref)("idle");
			const treeError = (0, vue.ref)("");
			const treeQuery = (0, vue.ref)("");
			const treeBusy = (0, vue.ref)(false);
			const treeBusyPath = (0, vue.ref)("");
			let treeToken = 0;
			const treeTarget = (0, vue.computed)(() => {
				const ctx = dirScope.value;
				if (!ctx) return null;
				const dir = ctx.dirPath ? "/" + ctx.dirPath.split("/").filter(Boolean).map(encodeURIComponent).join("/") : "";
				return parseTarget(CANONICAL_ORIGIN + "/" + ctx.owner + "/" + ctx.repo + "/tree/" + encodeURIComponent(ctx.ref || "HEAD") + dir);
			});
			const treeRows = (0, vue.computed)(() => {
				const query = treeQuery.value.trim().toLowerCase();
				const files = treeEntries.value.filter((entry) => entry.type === "file");
				if (!query) return files;
				return files.filter((entry) => (entry.name + " " + entry.path).toLowerCase().includes(query));
			});
			const isContextDirActive = (0, vue.computed)(() => {
				const value = target.value;
				return !!value && value.type === "repo" && !!dirScope.value && value.dirPath === dirScope.value.dirPath;
			});
			async function loadDirectory() {
				const listing = treeTarget.value;
				if (!listing) return;
				const token = ++treeToken;
				treePhase.value = "loading";
				treeError.value = "";
				try {
					const entries = await loadTree(listing);
					if (token !== treeToken) return;
					treeEntries.value = entries;
					treePhase.value = "ready";
				} catch (error) {
					if (token !== treeToken) return;
					treePhase.value = "error";
					treeError.value = String(error?.message || error);
				}
			}
			function selectEntry(entry) {
				const value = dirScope.value;
				if (!value) return;
				const base = CANONICAL_ORIGIN + "/" + value.owner + "/" + value.repo + "/" + (entry.type === "directory" ? "tree/" : "blob/") + encodeURIComponent(value.ref || "HEAD");
				const path = entry.path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
				openTarget(base + "/" + path);
			}
			function selectContextDir() {
				const listing = treeTarget.value;
				if (!listing?.pageUrl) return;
				openTarget(listing.pageUrl);
			}
			async function downloadTreeFile(entry) {
				const listing = treeTarget.value;
				if (!listing || treeBusy.value) return;
				treeBusyPath.value = entry.path;
				treeBusy.value = true;
				try {
					const outcome = await downloadFile(rawFileUrl(listing, entry.path), entry.name, planOf("dir"));
					(0, _hutolu_core.showToast)(outcome === "opened" ? "已在新标签页打开" : "已开始下载", "success");
				} catch (error) {
					(0, _hutolu_core.showToast)("文件下载失败：" + String(error?.message || error), "error");
				} finally {
					treeBusy.value = false;
					treeBusyPath.value = "";
				}
			}
			const activePath = (0, vue.computed)(() => {
				const value = target.value;
				return value && value.type === "file" ? contentPath(value) : "";
			});
			(0, vue.watch)(dirScope, (scope) => {
				treeToken++;
				treeQuery.value = "";
				if (scope) loadDirectory();
				else {
					treeEntries.value = [];
					treePhase.value = "idle";
					treeError.value = "";
				}
			}, { immediate: true });
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), { class: "pa-3" }, {
					default: (0, vue.withCtx)(() => [
						(0, vue.createElementVNode)("div", _hoisted_1$19, [(0, vue.createElementVNode)("div", _hoisted_2$15, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiFolder) }, null, 8, ["icon"]), _cache[2] || (_cache[2] = (0, vue.createElementVNode)("span", null, "目录内容", -1))]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
							modelValue: treeQuery.value,
							"onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => treeQuery.value = $event),
							class: "flex-grow-1",
							variant: "outlined",
							rounded: "pill",
							"hide-details": "",
							placeholder: "过滤目录内文件…",
							"aria-label": "过滤目录内文件",
							autocomplete: "off",
							spellcheck: "false",
							disabled: treePhase.value === "loading" || treePhase.value === "idle",
							"prepend-inner-icon": (0, vue.unref)(mdiFilterVariant)
						}, null, 8, [
							"modelValue",
							"disabled",
							"prepend-inner-icon"
						])]),
						(0, vue.unref)(dirScope) ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_3$11, [(0, vue.createElementVNode)("span", _hoisted_4$7, (0, vue.toDisplayString)((0, vue.unref)(dirScope).dirPath ? "仓库根目录 / " + (0, vue.unref)(dirScope).dirPath : "仓库根目录"), 1), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
							size: "small",
							variant: "tonal"
						}, {
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)((0, vue.unref)(dirScope).ref || "HEAD"), 1)]),
							_: 1
						})])) : (0, vue.createCommentVNode)("", true),
						treePhase.value === "loading" || treePhase.value === "idle" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_5$4, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VProgressCircular), {
							indeterminate: "",
							size: "14",
							width: "2"
						}), _cache[3] || (_cache[3] = (0, vue.createElementVNode)("span", null, "正在读取目录内容…", -1))])) : treePhase.value === "error" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_6$2, [(0, vue.createElementVNode)("span", { title: treeError.value }, "无法读取目录内容", 8, _hoisted_7$1), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), { onClick: loadDirectory }, {
							default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)("重试", -1)])]),
							_: 1
						})])) : ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VList), {
							key: 3,
							class: "mt-1 htl-pick-list"
						}, {
							default: (0, vue.withCtx)(() => [(0, vue.createVNode)(vue.TransitionGroup, {
								name: "htl-list",
								tag: "div"
							}, {
								default: (0, vue.withCtx)(() => [
									(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										key: "dir",
										lines: "one",
										active: isContextDirActive.value,
										onClick: selectContextDir
									}, {
										prepend: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), {
											icon: (0, vue.unref)(mdiFolder),
											color: "primary"
										}, null, 8, ["icon"])]),
										append: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
											text: "下载整个目录",
											location: "top",
											"content-class": "htl-tooltip",
											"open-delay": "250"
										}, {
											activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
												"aria-label": "下载整个目录",
												icon: (0, vue.unref)(mdiFolderDownloadOutline),
												size: "small",
												density: "comfortable"
											}, tipProps, { onClick: _cache[1] || (_cache[1] = (0, vue.withModifiers)(($event) => (0, vue.unref)(openDirDownload)(treeTarget.value, "direct"), ["stop"])) }), null, 16, ["icon"])]),
											_: 1
										})]),
										default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
											default: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createTextVNode)("当前目录本身", -1)])]),
											_: 1
										}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemSubtitle), null, {
											default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)((0, vue.unref)(dirScope)?.dirPath || "仓库根目录"), 1)]),
											_: 1
										})]),
										_: 1
									}, 8, ["active"]),
									((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(treeRows.value, (entry) => {
										return (0, vue.openBlock)(), (0, vue.createBlock)(DirEntryRow_default, {
											key: entry.path,
											entry,
											active: activePath.value === entry.path,
											busy: treeBusy.value,
											"busy-path": treeBusyPath.value,
											onSelect: ($event) => selectEntry(entry),
											onDownload: ($event) => downloadTreeFile(entry)
										}, null, 8, [
											"entry",
											"active",
											"busy",
											"busy-path",
											"onSelect",
											"onDownload"
										]);
									}), 128)),
									!treeEntries.value.length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), { key: "empty" }, {
										default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: "text-caption text-medium-emphasis" }, {
											default: (0, vue.withCtx)(() => [..._cache[6] || (_cache[6] = [(0, vue.createTextVNode)("该目录为空", -1)])]),
											_: 1
										})]),
										_: 1
									})) : !treeRows.value.length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), { key: "nomatch" }, {
										default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: "text-caption text-medium-emphasis" }, {
											default: (0, vue.withCtx)(() => [..._cache[7] || (_cache[7] = [(0, vue.createTextVNode)("无匹配文件", -1)])]),
											_: 1
										})]),
										_: 1
									})) : (0, vue.createCommentVNode)("", true)
								]),
								_: 1
							})]),
							_: 1
						}))
					]),
					_: 1
				});
			};
		}
	});
	var TypeChips_default = (0, vue.defineComponent)({
		__name: "TypeChips",
		setup(__props) {
			const value = (0, vue.computed)(() => target.value);
			const inScope = (0, vue.computed)(() => !!dirScope.value);
			const isDirPage = (0, vue.computed)(() => !!value.value?.dirPath && !!value.value?.pageUrl.includes("/tree/"));
			const showsDir = (0, vue.computed)(() => inScope.value || isDirPage.value || value.value?.type === "repo" && !!value.value?.dirPath);
			const showsFile = (0, vue.computed)(() => value.value?.type === "file" && (inScope.value || !isDirPage.value));
			const showsRelease = (0, vue.computed)(() => !inScope.value && !isDirPage.value && value.value?.type === "release");
			const showsRepo = (0, vue.computed)(() => !inScope.value && !isDirPage.value && value.value?.type === "repo" && !value.value?.dirPath);
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, [
					showsDir.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 0,
						size: "small",
						variant: "tonal"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[0] || (_cache[0] = [(0, vue.createTextVNode)("目录", -1)])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					showsFile.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 1,
						size: "small",
						variant: "tonal"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)("单文件", -1)])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					showsRelease.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 2,
						size: "small",
						variant: "tonal"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)("发行版", -1)])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					showsRepo.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 3,
						size: "small",
						variant: "tonal"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)("整仓归档", -1)])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true),
					!showsDir.value && !showsFile.value && !showsRelease.value && !showsRepo.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 4,
						size: "small",
						variant: "tonal"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)(" 未识别 ", -1)])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true)
				], 64);
			};
		}
	});
	var _hoisted_1$18 = { class: "d-flex align-center ga-2 mt-3" };
	var _hoisted_2$14 = { class: "text-subtitle-1 flex-1-1-0 htl-wrap-title" };
	var _hoisted_3$10 = { class: "text-caption text-medium-emphasis" };
	var _hoisted_4$6 = { class: "d-flex flex-wrap ga-1 mt-2" };
	var TargetCard_default = (0, vue.defineComponent)({
		__name: "TargetCard",
		setup(__props) {
			const input = (0, vue.ref)(target.value?.pageUrl || location.href);
			const parsed = (0, vue.computed)(() => target.value);
			const parsing = (0, vue.ref)(false);
			const treeTarget = (0, vue.computed)(() => {
				const ctx = dirScope.value;
				if (!ctx) return null;
				const dir = ctx.dirPath ? "/" + ctx.dirPath.split("/").filter(Boolean).map(encodeURIComponent).join("/") : "";
				return parseTarget(CANONICAL_ORIGIN + "/" + ctx.owner + "/" + ctx.repo + "/tree/" + encodeURIComponent(ctx.ref || "HEAD") + dir);
			});
			const headTitle = (0, vue.computed)(() => {
				const listing = treeTarget.value;
				if (listing) return targetLabel(listing);
				return parsed.value ? targetLabel(parsed.value) : "";
			});
			const refText = (0, vue.computed)(() => {
				const value = parsed.value;
				if (!value) return "";
				if (value.type === "repo" && (!value.ref || value.ref === "HEAD")) return "main";
				return value.tag || value.ref || value.branch || "HEAD";
			});
			const subLine = (0, vue.computed)(() => {
				const value = parsed.value;
				if (!value) return "";
				const parts = [refText.value];
				if (value.dirPath) parts.push(value.dirPath);
				if (value.filename) parts.push(value.owner + "/" + value.repo);
				return parts.join(" · ");
			});
			async function apply() {
				if (parsing.value) return;
				parsing.value = true;
				try {
					if (openTarget(input.value) && target.value?.pageUrl) input.value = target.value.pageUrl;
					await (0, vue.nextTick)();
				} finally {
					parsing.value = false;
				}
			}
			async function copy() {
				const value = parsed.value;
				const href = value && value.type === "repo" && value.dirPath ? value.pageUrl : value?.url || input.value;
				await (0, _hutolu_core.copyText)(href);
				(0, _hutolu_core.showToast)("已复制", "success");
			}
			function openPage() {
				const href = parsed.value?.pageUrl || parsed.value?.url;
				if (href) window.open(href, "_blank", "noopener");
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), { class: "pa-3" }, {
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
						modelValue: input.value,
						"onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => input.value = $event),
						placeholder: "粘贴 GitHub 链接",
						variant: "outlined",
						"hide-details": "",
						onKeydown: (0, vue.withKeys)(apply, ["enter"])
					}, {
						"append-inner": (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
							text: "解析链接",
							location: "top",
							"content-class": "htl-tooltip",
							"open-delay": "250"
						}, {
							activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								icon: (0, vue.unref)(mdiArrowRight),
								loading: parsing.value,
								"aria-label": "解析链接",
								size: "small",
								density: "comfortable"
							}, tipProps, { onClick: apply }), null, 16, ["icon", "loading"])]),
							_: 1
						})]),
						_: 1
					}, 8, ["modelValue"]), parsed.value ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 0 }, [
						(0, vue.createElementVNode)("div", _hoisted_1$18, [
							(0, vue.createElementVNode)("div", _hoisted_2$14, (0, vue.toDisplayString)(headTitle.value), 1),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
								text: "复制链接",
								location: "top",
								"content-class": "htl-tooltip",
								"open-delay": "250"
							}, {
								activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
									icon: (0, vue.unref)(mdiContentCopy),
									"aria-label": "复制链接",
									size: "small",
									density: "comfortable"
								}, tipProps, { onClick: copy }), null, 16, ["icon"])]),
								_: 1
							}),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VMenu), { location: "bottom end" }, {
								activator: (0, vue.withCtx)(({ props: menuProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
									text: "更多操作",
									location: "top",
									"content-class": "htl-tooltip",
									"open-delay": "250"
								}, {
									activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
										icon: (0, vue.unref)(mdiDotsHorizontal),
										"aria-label": "更多",
										size: "small",
										density: "comfortable"
									}, {
										...menuProps,
										...tipProps
									}), null, 16, ["icon"])]),
									_: 2
								}, 1024)]),
								default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), null, {
									default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										title: "复制链接",
										"prepend-icon": (0, vue.unref)(mdiContentCopy),
										onClick: copy
									}, null, 8, ["prepend-icon"]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
										title: "打开页面",
										"prepend-icon": (0, vue.unref)(mdiOpenInNew),
										onClick: openPage
									}, null, 8, ["prepend-icon"])]),
									_: 1
								})]),
								_: 1
							})
						]),
						(0, vue.createElementVNode)("div", _hoisted_3$10, (0, vue.toDisplayString)(subLine.value), 1),
						(0, vue.createElementVNode)("div", _hoisted_4$6, [
							(0, vue.createVNode)(TypeChips_default),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
								size: "small",
								variant: "elevated",
								color: "primary"
							}, {
								default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)("当前", -1)])]),
								_: 1
							}),
							parsed.value.type === "repo" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
								key: 0,
								size: "small",
								variant: "elevated",
								color: "primary"
							}, {
								default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)("默认", -1)])]),
								_: 1
							})) : (0, vue.createCommentVNode)("", true)
						])
					], 64)) : (0, vue.createCommentVNode)("", true)]),
					_: 1
				});
			};
		}
	});
	var _hoisted_1$17 = { class: "d-flex align-center ga-2" };
	var _hoisted_2$13 = {
		key: 0,
		class: "text-primary"
	};
	var _hoisted_3$9 = {
		key: 0,
		class: "text-caption text-medium-emphasis text-no-wrap text-truncate"
	};
	var _hoisted_4$5 = {
		key: 1,
		class: "text-caption text-medium-emphasis"
	};
	var VersionCard_default = (0, vue.defineComponent)({
		__name: "VersionCard",
		setup(__props) {
			const parsed = (0, vue.computed)(() => target.value);
			const refText = (0, vue.computed)(() => {
				const value = parsed.value;
				if (!value) return "";
				if (value.type === "repo" && (!value.ref || value.ref === "HEAD")) return "main";
				return value.tag || value.ref || value.branch || "HEAD";
			});
			const versionItems = (0, vue.computed)(() => isReleaseContext.value ? releases.value.map((item) => ({
				title: item.tag,
				value: item.tag,
				latest: item.latest
			})) : [{
				title: refText.value,
				value: refText.value,
				latest: false
			}]);
			const versionValue = (0, vue.computed)(() => isReleaseContext.value ? currentRelease.value?.tag || refText.value : refText.value);
			const releaseDate = (0, vue.computed)(() => currentRelease.value?.publishedAt ? currentRelease.value.publishedAt.slice(0, 10) : "");
			function onVersion(value) {
				if (isReleaseContext.value) selectRelease(value);
			}
			function switchLatest() {
				if (latestRelease.value) selectRelease(latestRelease.value.tag);
			}
			return (_ctx, _cache) => {
				return parsed.value && versionItems.value.length > 1 ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					key: 0,
					class: "pa-3 d-flex flex-column ga-2"
				}, {
					default: (0, vue.withCtx)(() => [
						(0, vue.createElementVNode)("div", _hoisted_1$17, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiTag) }, null, 8, ["icon"]), _cache[0] || (_cache[0] = (0, vue.createElementVNode)("span", { class: "text-subtitle-2" }, "资产信息", -1))]),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VSelect), {
							label: parsed.value.type === "release" ? "版本" : "分支",
							items: versionItems.value,
							"model-value": versionValue.value,
							variant: "outlined",
							"hide-details": "",
							"onUpdate:modelValue": onVersion
						}, {
							item: (0, vue.withCtx)(({ props: itemProps, item }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), (0, vue.mergeProps)(itemProps, { title: void 0 }), {
								title: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(item.title), 1), item.latest ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("span", _hoisted_2$13, " · 最新")) : (0, vue.createCommentVNode)("", true)]),
								_: 2
							}, 1040)]),
							_: 1
						}, 8, [
							"label",
							"items",
							"model-value"
						]),
						(0, vue.unref)(latestRelease) && (0, vue.unref)(currentRelease) && !(0, vue.unref)(isLatest) ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_3$9, [
							_cache[1] || (_cache[1] = (0, vue.createTextVNode)(" 当前不是最新发行版（", -1)),
							(0, vue.createElementVNode)("span", {
								class: "text-primary font-weight-bold",
								role: "button",
								"aria-label": "切换到最新发行版",
								style: { "cursor": "pointer" },
								onClick: switchLatest
							}, "切换到最新 " + (0, vue.toDisplayString)((0, vue.unref)(latestRelease).tag), 1),
							_cache[2] || (_cache[2] = (0, vue.createTextVNode)("） ", -1))
						])) : (0, vue.createCommentVNode)("", true),
						releaseDate.value ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_4$5, (0, vue.toDisplayString)(releaseDate.value) + " 更新", 1)) : (0, vue.createCommentVNode)("", true)
					]),
					_: 1
				})) : (0, vue.createCommentVNode)("", true);
			};
		}
	});
	var _hoisted_1$16 = { class: "htl-page-fill pt-3 d-flex flex-column ga-3" };
	var InfoPage_default = (0, vue.defineComponent)({
		__name: "InfoPage",
		setup(__props) {
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$16, [
					(0, vue.createVNode)(TargetCard_default),
					(0, vue.createVNode)(CommitCard_default),
					(0, vue.createVNode)(VersionCard_default),
					(0, vue.createVNode)(AssetCard_default),
					(0, vue.unref)(dirScope) ? ((0, vue.openBlock)(), (0, vue.createBlock)(DirCard_default, { key: 0 })) : (0, vue.createCommentVNode)("", true)
				]);
			};
		}
	});
	var mode = accelMode;
	var keyword = accelQuery;
	var isDirTarget = (0, vue.computed)(() => !!target.value && target.value.type === "repo" && !!target.value.dirPath);
	var dirDownloadMode = (0, vue.computed)(() => isDirTarget.value && mode.value === "download");
	var modeList = (0, vue.computed)(() => (target.value ? availableSources(target.value.type, target.value) : []).filter((item) => mode.value === "download" ? item.mode === "download" : item.mode === "redirect"));
	var frozenOrder = (0, vue.shallowRef)(null);
	var sourceList = (0, vue.computed)(() => {
		const items = modeList.value.filter((item) => {
			const query = keyword.value.trim().toLowerCase();
			if (!query) return true;
			return (item.title + " " + item.host + " " + item.template).toLowerCase().includes(query);
		});
		const order = frozenOrder.value;
		if (!order) return sortByLatency(items);
		return items.slice().sort((left, right) => (order.get(left.template) ?? 0) - (order.get(right.template) ?? 0));
	});
	(0, vue.watch)(testing, (on) => {
		if (!on) {
			frozenOrder.value = null;
			return;
		}
		const order = new Map();
		sourceList.value.forEach((item, index) => order.set(item.template, index));
		frozenOrder.value = order;
	});
	var dirFiles = (0, vue.computed)(() => {
		const query = keyword.value.trim().toLowerCase();
		return sortDirFiles(query ? dirJob.items.filter((item) => item.path.toLowerCase().includes(query)) : dirJob.items);
	});
	var _hoisted_1$15 = {
		key: 0,
		class: "htl-fab-layer"
	};
	var _hoisted_2$12 = {
		key: 1,
		class: "htl-fab-layer ga-2"
	};
	var AccelFab_default = (0, vue.defineComponent)({
		__name: "AccelFab",
		setup(__props) {
			const dirFabActions = (0, vue.computed)(() => [{
				key: "download",
				icon: dirJob.phase === "running" ? mdiStop : mdiDownload,
				label: dirJob.phase === "running" ? "停止下载" : dirJob.counts.done ? "继续下载" : "开始下载",
				color: dirJob.phase === "running" ? "error" : "primary",
				disabled: dirJob.phase === "loading" || dirJob.phase === "error" || dirJob.singleBusy,
				onClick: () => toggleDirDownload()
			}, {
				key: "check",
				icon: mdiSpeedometer,
				label: "测速未完成文件",
				color: "secondary",
				loading: dirJob.checking,
				disabled: dirJob.phase === "running" || !dirJob.counts.failed && !dirJob.counts.pending,
				onClick: () => void testIncompleteFiles()
			}]);
			return (_ctx, _cache) => {
				return (0, vue.unref)(dirDownloadMode) ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$15, [(0, vue.createVNode)((0, vue.unref)(_hutolu_core.FabMenu), { actions: dirFabActions.value }, null, 8, ["actions"])])) : ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_2$12, [(0, vue.unref)(isDirTarget) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
					key: 0,
					text: "下载目录",
					location: "left",
					"content-class": "htl-tooltip",
					"open-delay": "250"
				}, {
					activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VFab), (0, vue.mergeProps)({
						color: "primary",
						size: "large",
						density: "default",
						icon: "",
						"aria-label": "下载目录"
					}, tipProps, { onClick: _cache[0] || (_cache[0] = ($event) => (0, vue.unref)(openDirDownload)((0, vue.unref)(target), "shard")) }), {
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiFolderDownloadOutline) }, null, 8, ["icon"])]),
						_: 1
					}, 16)]),
					_: 1
				})) : (0, vue.createCommentVNode)("", true), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
					text: (0, vue.unref)(testing) ? "正在测速…" : "全部测速",
					location: "left",
					"content-class": "htl-tooltip",
					"open-delay": "250"
				}, {
					activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VFab), (0, vue.mergeProps)({
						color: "primary",
						size: "large",
						density: "default",
						icon: "",
						loading: (0, vue.unref)(testing),
						disabled: (0, vue.unref)(busy),
						"aria-label": "全部测速"
					}, tipProps, { onClick: _cache[1] || (_cache[1] = ($event) => (0, vue.unref)(testAll)((0, vue.unref)(mode))) }), {
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiLightningBolt) }, null, 8, ["icon"])]),
						_: 1
					}, 16, ["loading", "disabled"])]),
					_: 1
				}, 8, ["text"])]));
			};
		}
	});
	var _hoisted_1$14 = { class: "d-flex align-center ga-2" };
	var _hoisted_2$11 = {
		class: "text-subtitle-1 flex-grow-1",
		style: { "min-width": "0" }
	};
	var _hoisted_3$8 = { class: "d-flex align-center ga-2" };
	var AccelHeadCard_default = (0, vue.defineComponent)({
		__name: "AccelHeadCard",
		setup(__props) {
			const value = (0, vue.computed)(() => target.value);
			const type = (0, vue.computed)(() => {
				const item = value.value;
				if (!item) return "";
				if (item.type === "repo" && item.dirPath) return "dir";
				return item.type;
			});
			const stats = (0, vue.ref)({
				total: 0,
				ok: 0,
				tested: 0,
				failed: 0
			});
			const dirStats = (0, vue.ref)({
				done: 0,
				total: 0,
				saved: 0,
				failed: 0,
				phase: "idle",
				checking: false
			});
			function refreshStats() {
				const items = modeList.value;
				stats.value = {
					total: items.length,
					ok: items.filter((item) => latency$1[item.template] === "ok").length,
					tested: items.filter((item) => latency$1[item.template] != null).length,
					failed: items.filter((item) => _hutolu_core.latency.isFailed(latency$1[item.template])).length
				};
				dirStats.value = {
					done: dirJob.counts.done,
					total: dirJob.counts.total,
					saved: dirJob.counts.saved,
					failed: dirJob.counts.failed,
					phase: dirJob.phase,
					checking: dirJob.checking
				};
			}
			(0, vue.watch)([
				modeList,
				mode,
				() => dirJob.counts,
				() => dirJob.phase,
				() => dirJob.checking
			], refreshStats, { deep: true });
			refreshStats();
			const statsTimer = window.setInterval(refreshStats, 600);
			(0, vue.onBeforeUnmount)(() => window.clearInterval(statsTimer));
			const statsText = (0, vue.computed)(() => {
				const s = stats.value;
				const dir = dirStats.value;
				if (dirDownloadMode.value) {
					if (dir.phase === "loading") return "正在读取目录文件…";
					if (dir.phase === "error") return "目录文件读取失败";
					const tail = dir.checking ? " · 测速中" : dir.phase === "running" ? " · 下载中" : "";
					return "完成 " + dir.done + "/" + dir.total + (dir.saved ? " · 已单独 " + dir.saved : "") + (dir.failed ? " · 失败 " + dir.failed : "") + tail;
				}
				if (mode.value === "redirect") return "共 " + s.total + " 个 · 可用 " + s.ok + " · 失败 " + s.failed;
				return "共 " + s.total + " 个 · 已测 " + s.tested + (s.failed ? " · 异常 " + s.failed : "");
			});
			const placeholder = (0, vue.computed)(() => statsText.value || (dirDownloadMode.value ? "按文件名筛选" : "按域名或模板筛选"));
			return (_ctx, _cache) => {
				const _component_VCard = (0, vue.resolveComponent)("VCard");
				return (0, vue.openBlock)(), (0, vue.createBlock)(_component_VCard, { class: "pa-3 d-flex flex-column ga-2" }, {
					default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", _hoisted_1$14, [(0, vue.createElementVNode)("div", _hoisted_2$11, (0, vue.toDisplayString)(value.value ? (0, vue.unref)(targetLabel)(value.value) : "未识别到内容"), 1), type.value === "release" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 0,
						size: "small",
						variant: "tonal",
						class: "flex-shrink-0"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)("发行版", -1)])]),
						_: 1
					})) : type.value === "file" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 1,
						size: "small",
						variant: "tonal",
						class: "flex-shrink-0"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)("单文件", -1)])]),
						_: 1
					})) : type.value === "dir" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 2,
						size: "small",
						variant: "tonal",
						class: "flex-shrink-0"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createTextVNode)("目录", -1)])]),
						_: 1
					})) : type.value === "repo" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
						key: 3,
						size: "small",
						variant: "tonal",
						class: "flex-shrink-0"
					}, {
						default: (0, vue.withCtx)(() => [..._cache[6] || (_cache[6] = [(0, vue.createTextVNode)("整仓归档", -1)])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true)]), (0, vue.createElementVNode)("div", _hoisted_3$8, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VMenu), { location: "bottom start" }, {
						activator: (0, vue.withCtx)(({ props: menuProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							variant: "elevated",
							density: "default",
							link: "",
							"aria-label": "选择下载模式",
							"append-icon": (0, vue.unref)(mdiChevronDown),
							style: {
								"--v-chip-height": "36px",
								paddingInline: "16px"
							}
						}, menuProps), {
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)((0, vue.unref)(mode) === "download" ? "下载" : "重定向"), 1)]),
							_: 1
						}, 16, ["append-icon"])]),
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), { class: "htl-menu-fit" }, {
							default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
								title: "下载",
								"prepend-icon": (0, vue.unref)(mdiDownload),
								active: (0, vue.unref)(mode) === "download",
								color: "primary",
								onClick: _cache[0] || (_cache[0] = ($event) => mode.value = "download")
							}, {
								append: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
									variant: "elevated",
									color: "primary",
									style: (0, vue.normalizeStyle)((0, vue.unref)(mode) === "download" ? void 0 : { visibility: "hidden" })
								}, {
									default: (0, vue.withCtx)(() => [..._cache[7] || (_cache[7] = [(0, vue.createTextVNode)("当前", -1)])]),
									_: 1
								}, 8, ["style"])]),
								_: 1
							}, 8, ["prepend-icon", "active"]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
								title: "重定向",
								"prepend-icon": (0, vue.unref)(mdiLinkVariant),
								active: (0, vue.unref)(mode) === "redirect",
								color: "primary",
								onClick: _cache[1] || (_cache[1] = ($event) => mode.value = "redirect")
							}, {
								append: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
									variant: "elevated",
									color: "primary",
									style: (0, vue.normalizeStyle)((0, vue.unref)(mode) === "redirect" ? void 0 : { visibility: "hidden" })
								}, {
									default: (0, vue.withCtx)(() => [..._cache[8] || (_cache[8] = [(0, vue.createTextVNode)("当前", -1)])]),
									_: 1
								}, 8, ["style"])]),
								_: 1
							}, 8, ["prepend-icon", "active"])]),
							_: 1
						})]),
						_: 1
					}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
						modelValue: (0, vue.unref)(keyword),
						"onUpdate:modelValue": _cache[2] || (_cache[2] = ($event) => (0, vue.isRef)(keyword) ? keyword.value = $event : null),
						class: "htl-field-36 flex-grow-1",
						variant: "outlined",
						density: "compact",
						rounded: "pill",
						"hide-details": "",
						placeholder: placeholder.value,
						"aria-label": (0, vue.unref)(dirDownloadMode) ? "按文件名过滤目录文件" : "按域名或模板过滤加速源",
						autocomplete: "off",
						spellcheck: "false",
						"prepend-inner-icon": (0, vue.unref)(mdiFilterVariant)
					}, null, 8, [
						"modelValue",
						"placeholder",
						"aria-label",
						"prepend-inner-icon"
					])])]),
					_: 1
				});
			};
		}
	});
	var AccelSourceList_default = (0, vue.defineComponent)({
		__name: "AccelSourceList",
		setup(__props) {
			function disableSource(item) {
				toggleSource(item, false);
				(0, _hutolu_core.showToast)("已禁用 " + item.title, "info");
			}
			function openSource(item) {
				download(item);
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, [(0, vue.unref)(sourceList).length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					key: 0,
					variant: "flat",
					class: "overflow-hidden"
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", null, [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)((0, vue.unref)(sourceList), (item) => {
						return (0, vue.openBlock)(), (0, vue.createBlock)(AccelRow_default, {
							key: item.template,
							item,
							latency: (0, vue.unref)(latency$1),
							"testing-map": (0, vue.unref)(testingMap),
							"has-target": !!(0, vue.unref)(target),
							onOpen: openSource,
							onTest: (0, vue.unref)(testSource),
							onDisable: disableSource
						}, null, 8, [
							"item",
							"latency",
							"testing-map",
							"has-target",
							"onTest"
						]);
					}), 128))])]),
					_: 1
				})) : (0, vue.createCommentVNode)("", true), !(0, vue.unref)(sourceList).length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VEmptyState), {
					key: 1,
					icon: (0, vue.unref)(target) ? (0, vue.unref)(mdiFilterVariant) : (0, vue.unref)(mdiLinkVariant),
					title: (0, vue.unref)(target) ? (0, vue.unref)(isDirTarget) ? "没有可用的重定向源" : "没有符合条件的加速源" : "还没有解析到下载内容",
					text: (0, vue.unref)(target) ? "换个关键词，或清空筛选后再试" : "先到「信息」页粘贴 GitHub 链接"
				}, (0, vue.createSlots)({ _: 2 }, [(0, vue.unref)(isDirTarget) ? {
					name: "actions",
					fn: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
						color: "primary",
						"prepend-icon": (0, vue.unref)(mdiFolderDownloadOutline),
						onClick: _cache[0] || (_cache[0] = ($event) => (0, vue.unref)(openDirDownload)((0, vue.unref)(target), "direct"))
					}, {
						default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)(" 下载目录（直连） ", -1)])]),
						_: 1
					}, 8, ["prepend-icon"])]),
					key: "0"
				} : void 0]), 1032, [
					"icon",
					"title",
					"text"
				])) : (0, vue.createCommentVNode)("", true)], 64);
			};
		}
	});
	var _hoisted_1$13 = {
		key: 0,
		class: "d-flex align-center ga-2 pa-3 text-caption"
	};
	var _hoisted_2$10 = {
		key: 1,
		class: "d-flex flex-column ga-2 pa-3"
	};
	var _hoisted_3$7 = { class: "text-body-2 text-error" };
	var _hoisted_4$4 = { class: "d-flex ga-2 flex-wrap" };
	var _hoisted_5$3 = { key: 2 };
	var DirTaskPanel_default = (0, vue.defineComponent)({
		__name: "DirTaskPanel",
		setup(__props) {
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					variant: "flat",
					class: "overflow-hidden"
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.unref)(dirJob).phase === "loading" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$13, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VProgressCircular), {
						indeterminate: "",
						size: "14",
						width: "2"
					}), (0, vue.createElementVNode)("span", null, (0, vue.toDisplayString)((0, vue.unref)(dirJob).note || "正在读取目录文件…"), 1)])) : (0, vue.unref)(dirJob).phase === "error" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_2$10, [(0, vue.createElementVNode)("div", _hoisted_3$7, (0, vue.toDisplayString)((0, vue.unref)(dirJob).error), 1), (0, vue.createElementVNode)("div", _hoisted_4$4, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
						size: "small",
						variant: "tonal",
						"prepend-icon": (0, vue.unref)(mdiRefresh),
						onClick: (0, vue.unref)(reloadDirFiles)
					}, {
						default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)("重试读取", -1)])]),
						_: 1
					}, 8, ["prepend-icon", "onClick"]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
						size: "small",
						variant: "tonal",
						"prepend-icon": (0, vue.unref)(mdiFolderDownloadOutline),
						onClick: _cache[0] || (_cache[0] = ($event) => (0, vue.unref)(openDirDownload)((0, vue.unref)(target), "direct"))
					}, {
						default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)(" 打开下载面板 ", -1)])]),
						_: 1
					}, 8, ["prepend-icon"])])])) : (0, vue.unref)(dirFiles).length ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_5$3, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VVirtualScroll), {
						items: (0, vue.unref)(dirFiles),
						"item-height": 64,
						height: "420"
					}, {
						default: (0, vue.withCtx)(({ item }) => [(0, vue.createVNode)(DirFileRow_default, { item }, null, 8, ["item"])]),
						_: 1
					}, 8, ["items"])])) : ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VEmptyState), {
						key: 3,
						icon: (0, vue.unref)(mdiFilterVariant),
						title: (0, vue.unref)(keyword) ? "没有匹配的文件" : "目录里没有可下载的文件",
						text: (0, vue.unref)(keyword) ? "换个关键词，或清空筛选后再试" : "换一个目录，或到「信息」页重新解析链接"
					}, null, 8, [
						"icon",
						"title",
						"text"
					]))]),
					_: 1
				});
			};
		}
	});
	var CompatList_default = (0, vue.defineComponent)({
		__name: "CompatList",
		props: {
			items: {},
			expanded: { type: Boolean }
		},
		emits: ["pick"],
		setup(__props, { emit: __emit }) {
			const emit = __emit;
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VExpandTransition), null, {
					default: (0, vue.withCtx)(() => [(0, vue.withDirectives)((0, vue.createElementVNode)("div", null, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), {
						lines: false,
						class: "py-0"
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)(vue.TransitionGroup, {
							name: "htl-list",
							tag: "div"
						}, {
							default: (0, vue.withCtx)(() => [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(__props.items, (item) => {
								return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
									key: item.name,
									density: "compact",
									"prepend-icon": (0, vue.unref)(mdiSubdirectoryArrowRight),
									active: (0, vue.unref)(activeAssetName) === item.name,
									onClick: ($event) => emit("pick", item)
								}, {
									default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: "text-caption htl-wrap-title" }, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(item.name), 1)]),
										_: 2
									}, 1024)]),
									_: 2
								}, 1032, [
									"prepend-icon",
									"active",
									"onClick"
								]);
							}), 128))]),
							_: 1
						})]),
						_: 1
					})], 512), [[vue.vShow, __props.expanded]])]),
					_: 1
				});
			};
		}
	});
	var _hoisted_1$12 = {
		key: 0,
		class: "text-caption text-medium-emphasis text-no-wrap text-truncate mb-1"
	};
	var _hoisted_2$9 = {
		key: 1,
		class: "d-flex align-center ga-2 pa-2"
	};
	var _hoisted_3$6 = {
		key: 2,
		class: "d-flex align-center ga-2 pa-2"
	};
	var ReleaseRecommend_default = (0, vue.defineComponent)({
		__name: "ReleaseRecommend",
		props: { compact: { type: Boolean } },
		setup(__props) {
			const expanded = (0, vue.ref)(false);
			const platformText = (0, vue.computed)(() => platformLabel(assetProfile));
			const titleName = (0, vue.computed)(() => {
				const recommended = recommendedOf.value;
				const active = activeAssetName.value;
				if (isReleaseAsset.value && active && selectedCompatible.value) return active;
				if (recommended) return recommended.name;
				return (isReleaseAsset.value ? active : "") || "";
			});
			const alternatives = (0, vue.computed)(() => {
				const list = [];
				if (recommendedOf.value) list.push(recommendedOf.value);
				for (const item of compatibleOf.value) list.push(item);
				return list.filter((item) => item.name !== titleName.value);
			});
			function useRecommended() {
				if (recommendedOf.value) useAsset(recommendedOf.value);
			}
			function switchLatest() {
				if (latestRelease.value) selectRelease(latestRelease.value.tag);
			}
			function toggleCompat() {
				if (alternatives.value.length) expanded.value = !expanded.value;
			}
			function pick(item) {
				useAsset(item);
				expanded.value = false;
			}
			return (_ctx, _cache) => {
				return (0, vue.unref)(currentRelease) || (0, vue.unref)(releasePhase) === "loading" || (0, vue.unref)(releasePhase) === "error" ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					key: 0,
					class: "pa-2"
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.unref)(latestRelease) && (0, vue.unref)(currentRelease) && !(0, vue.unref)(isLatest) ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$12, [
						_cache[0] || (_cache[0] = (0, vue.createTextVNode)(" 当前不是最新发行版（", -1)),
						(0, vue.createElementVNode)("span", {
							class: "text-primary font-weight-bold",
							role: "button",
							"aria-label": "切换到最新发行版",
							style: { "cursor": "pointer" },
							onClick: switchLatest
						}, "切换到最新 " + (0, vue.toDisplayString)((0, vue.unref)(latestRelease).tag), 1),
						_cache[1] || (_cache[1] = (0, vue.createTextVNode)("） ", -1))
					])) : (0, vue.createCommentVNode)("", true), (0, vue.unref)(releasePhase) === "loading" && !(0, vue.unref)(currentRelease) ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_2$9, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VProgressCircular), {
						indeterminate: "",
						size: "16",
						width: "2"
					}), _cache[2] || (_cache[2] = (0, vue.createElementVNode)("span", { class: "text-caption" }, "正在读取发行版…", -1))])) : (0, vue.unref)(releasePhase) === "error" ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_3$6, [_cache[4] || (_cache[4] = (0, vue.createElementVNode)("span", { class: "text-body-2 flex-grow-1" }, "无法读取发行版列表", -1)), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), { onClick: (0, vue.unref)(loadReleaseList) }, {
						default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)("重试", -1)])]),
						_: 1
					}, 8, ["onClick"])])) : (0, vue.unref)(currentRelease) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VList), {
						key: 3,
						lines: false,
						class: "py-0"
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), { onClick: toggleCompat }, {
							append: (0, vue.withCtx)(() => [!(0, vue.unref)(selectedCompatible) && (0, vue.unref)(recommendedOf) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBtn), {
								key: 0,
								color: "primary",
								onClick: (0, vue.withModifiers)(useRecommended, ["stop"])
							}, {
								default: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createTextVNode)(" 使用推荐 ", -1)])]),
								_: 1
							})) : (0, vue.createCommentVNode)("", true)]),
							default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: (0, vue.normalizeClass)([__props.compact ? "text-body-2" : "text-subtitle-2", expanded.value ? "htl-wrap-title" : ""]) }, {
								default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(titleName.value || "未识别到资产"), 1)]),
								_: 1
							}, 8, ["class"]), platformText.value || alternatives.value.length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItemSubtitle), { key: 0 }, {
								default: (0, vue.withCtx)(() => [
									(0, vue.createTextVNode)((0, vue.toDisplayString)(platformText.value), 1),
									platformText.value && alternatives.value.length ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 0 }, [(0, vue.createTextVNode)(" · ")], 64)) : (0, vue.createCommentVNode)("", true),
									alternatives.value.length ? ((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, { key: 1 }, [(0, vue.createTextVNode)("另外有 " + (0, vue.toDisplayString)(alternatives.value.length) + " 个兼容资产", 1)], 64)) : (0, vue.createCommentVNode)("", true)
								]),
								_: 1
							})) : (0, vue.createCommentVNode)("", true)]),
							_: 1
						}), (0, vue.createVNode)(CompatList_default, {
							items: alternatives.value,
							expanded: expanded.value,
							onPick: pick
						}, null, 8, ["items", "expanded"])]),
						_: 1
					})) : (0, vue.createCommentVNode)("", true)]),
					_: 1
				})) : (0, vue.createCommentVNode)("", true);
			};
		}
	});
	var _hoisted_1$11 = { class: "htl-page-fill d-flex flex-column ga-2" };
	var _hoisted_2$8 = { class: "htl-sticky-head" };
	var AccelPage_default = (0, vue.defineComponent)({
		__name: "AccelPage",
		setup(__props) {
			(0, vue.watch)([() => target.value, mode], () => {
				if (dirDownloadMode.value) prepareDirDownload(target.value);
			}, { immediate: true });
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$11, [
					(0, vue.createElementVNode)("div", _hoisted_2$8, [(0, vue.unref)(accelRecommendVisible) ? ((0, vue.openBlock)(), (0, vue.createBlock)(ReleaseRecommend_default, {
						key: 0,
						compact: "",
						class: "mb-2"
					})) : (0, vue.createCommentVNode)("", true), (0, vue.createVNode)(AccelHeadCard_default)]),
					(0, vue.unref)(dirDownloadMode) ? ((0, vue.openBlock)(), (0, vue.createBlock)(DirTaskPanel_default, { key: 0 })) : ((0, vue.openBlock)(), (0, vue.createBlock)(AccelSourceList_default, { key: 1 })),
					(0, vue.createVNode)(AccelFab_default)
				]);
			};
		}
	});
	var _hoisted_1$10 = { class: "d-flex align-center flex-wrap ga-2" };
	var _hoisted_2$7 = { class: "d-flex flex-wrap ga-1" };
	var _hoisted_3$5 = { class: "d-flex flex-column ga-2" };
	var _hoisted_4$3 = { class: "d-flex flex-wrap ga-1" };
	var _hoisted_5$2 = { class: "d-flex flex-wrap ga-1" };
	var _hoisted_6$1 = { class: "d-flex flex-wrap ga-1" };
	var SourceFilters_default = (0, vue.defineComponent)({
		__name: "SourceFilters",
		props: (0, vue.mergeModels)({ summary: {} }, {
			"expanded": {
				type: Boolean,
				required: true
			},
			"expandedModifiers": {},
			"keyword": { required: true },
			"keywordModifiers": {},
			"status": { required: true },
			"statusModifiers": {},
			"mode": { required: true },
			"modeModifiers": {},
			"type": { required: true },
			"typeModifiers": {},
			"origin": { required: true },
			"originModifiers": {}
		}),
		emits: [
			"update:expanded",
			"update:keyword",
			"update:status",
			"update:mode",
			"update:type",
			"update:origin"
		],
		setup(__props) {
			const props = __props;
			const statusOptions = [
				{
					key: "all",
					label: "全部"
				},
				{
					key: "enabled",
					label: "已启用"
				},
				{
					key: "disabled",
					label: "已禁用"
				},
				{
					key: "removed",
					label: "可恢复"
				}
			];
			const modeOptions = [
				{
					key: "all",
					label: "全部"
				},
				{
					key: "download",
					label: "下载"
				},
				{
					key: "redirect",
					label: "重定向"
				}
			];
			const typeOptions = [
				{
					key: "all",
					label: "全部"
				},
				{
					key: "release",
					label: "发行版"
				},
				{
					key: "file",
					label: "文件"
				},
				{
					key: "dir",
					label: "目录"
				},
				{
					key: "repo",
					label: "仓库"
				}
			];
			const originOptions = [
				{
					key: "all",
					label: "全部"
				},
				{
					key: "builtin",
					label: "内置"
				},
				{
					key: "custom",
					label: "自定义"
				}
			];
			const expanded = (0, vue.useModel)(__props, "expanded");
			const keyword = (0, vue.useModel)(__props, "keyword");
			const status = (0, vue.useModel)(__props, "status");
			const mode = (0, vue.useModel)(__props, "mode");
			const type = (0, vue.useModel)(__props, "type");
			const origin = (0, vue.useModel)(__props, "origin");
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), { class: "pa-3 d-flex flex-column ga-2" }, {
					default: (0, vue.withCtx)(() => [
						(0, vue.createElementVNode)("div", _hoisted_1$10, [
							(0, vue.createElementVNode)("div", _hoisted_2$7, [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(statusOptions, (option) => {
								return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
									key: option.key,
									size: "small",
									density: "default",
									variant: status.value === option.key ? "elevated" : void 0,
									color: status.value === option.key ? "primary" : void 0,
									"aria-pressed": status.value === option.key,
									onClick: ($event) => status.value = option.key
								}, {
									default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.label), 1)]),
									_: 2
								}, 1032, [
									"variant",
									"color",
									"aria-pressed",
									"onClick"
								]);
							}), 64))]),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VSpacer)),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
								text: expanded.value ? "收起筛选" : "展开筛选",
								location: "bottom",
								"content-class": "htl-tooltip",
								"open-delay": "250"
							}, {
								activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
									"aria-expanded": expanded.value,
									"aria-label": expanded.value ? "收起筛选" : "展开筛选",
									icon: expanded.value ? (0, vue.unref)(mdiChevronUp) : (0, vue.unref)(mdiChevronDown),
									size: "small",
									density: "comfortable"
								}, tipProps, { onClick: _cache[0] || (_cache[0] = ($event) => expanded.value = !expanded.value) }), null, 16, [
									"aria-expanded",
									"aria-label",
									"icon"
								])]),
								_: 1
							}, 8, ["text"])
						]),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VExpandTransition), null, {
							default: (0, vue.withCtx)(() => [(0, vue.withDirectives)((0, vue.createElementVNode)("div", _hoisted_3$5, [
								(0, vue.createElementVNode)("div", _hoisted_4$3, [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(modeOptions, (option) => {
									return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
										key: option.key,
										size: "small",
										density: "default",
										variant: mode.value === option.key ? "elevated" : void 0,
										color: mode.value === option.key ? "primary" : void 0,
										"aria-pressed": mode.value === option.key,
										onClick: ($event) => mode.value = option.key
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.label), 1)]),
										_: 2
									}, 1032, [
										"variant",
										"color",
										"aria-pressed",
										"onClick"
									]);
								}), 64))]),
								(0, vue.createElementVNode)("div", _hoisted_5$2, [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(typeOptions, (option) => {
									return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
										key: option.key,
										size: "small",
										density: "default",
										variant: type.value === option.key ? "elevated" : void 0,
										color: type.value === option.key ? "primary" : void 0,
										"aria-pressed": type.value === option.key,
										onClick: ($event) => type.value = option.key
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.label), 1)]),
										_: 2
									}, 1032, [
										"variant",
										"color",
										"aria-pressed",
										"onClick"
									]);
								}), 64))]),
								(0, vue.createElementVNode)("div", _hoisted_6$1, [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(originOptions, (option) => {
									return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
										key: option.key,
										size: "small",
										density: "default",
										variant: origin.value === option.key ? "elevated" : void 0,
										color: origin.value === option.key ? "primary" : void 0,
										"aria-pressed": origin.value === option.key,
										onClick: ($event) => origin.value = option.key
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.label), 1)]),
										_: 2
									}, 1032, [
										"variant",
										"color",
										"aria-pressed",
										"onClick"
									]);
								}), 64))])
							], 512), [[vue.vShow, expanded.value]])]),
							_: 1
						}),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
							modelValue: keyword.value,
							"onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => keyword.value = $event),
							density: "compact",
							variant: "outlined",
							rounded: "pill",
							"hide-details": "",
							clearable: "",
							placeholder: props.summary || "按名称或模板筛选",
							"aria-label": "按名称或模板过滤来源",
							autocomplete: "off",
							spellcheck: "false",
							"prepend-inner-icon": (0, vue.unref)(mdiFilterVariant)
						}, null, 8, [
							"modelValue",
							"placeholder",
							"prepend-inner-icon"
						])
					]),
					_: 1
				});
			};
		}
	});
	var _hoisted_1$9 = { class: "flex-grow-1" };
	var _hoisted_2$6 = { class: "d-flex align-center justify-space-between ga-2 mb-1" };
	var _hoisted_3$4 = { class: "text-caption text-medium-emphasis" };
	var _hoisted_4$2 = { class: "text-truncate" };
	var _hoisted_5$1 = {
		class: "text-caption text-medium-emphasis",
		style: { "overflow-wrap": "anywhere" }
	};
	var SourcePreviewCard_default = (0, vue.defineComponent)({
		__name: "SourcePreviewCard",
		props: {
			template: {},
			mode: {}
		},
		setup(__props) {
			const props = __props;
			const testTargetOptions = [
				{
					key: "current",
					label: "当前链接"
				},
				{
					key: "release",
					label: "Release 资产"
				},
				{
					key: "file",
					label: "单文件 / Raw"
				},
				{
					key: "repo",
					label: "整仓"
				}
			];
			const TEST_TARGET_ICONS = {
				current: mdiCursorDefault,
				release: mdiTag,
				file: mdiFileDocumentOutline,
				repo: mdiSourceRepository
			};
			const testTargetKey = (0, vue.ref)("current");
			const testing = (0, vue.ref)(false);
			function testTargetIcon(key) {
				return TEST_TARGET_ICONS[key];
			}
			function targetFor(key) {
				if (key === "current") return target.value;
				const href = (prefs.settings.probes[key] || "").trim();
				return href ? parseTarget(href) : null;
			}
			const previewTarget = (0, vue.computed)(() => targetFor(testTargetKey.value));
			const testTargetLabel = (0, vue.computed)(() => testTargetOptions.find((item) => item.key === testTargetKey.value)?.label || "当前链接");
			const testTitle = (0, vue.computed)(() => {
				if (!previewTarget.value) return "未选择测试链接 · " + testTargetLabel.value;
				return (props.mode === "redirect" ? "测试重定向" : "测试下载") + " · " + testTargetLabel.value;
			});
			const preview = (0, vue.computed)(() => {
				const value = props.template.trim();
				if (!value) return "";
				try {
					return buildUrl(value, previewTarget.value);
				} catch {
					return value;
				}
			});
			const testSourceItem = (0, vue.computed)(() => ({
				title: "测试加速源",
				host: "",
				url: props.template,
				template: props.template,
				disabled: false,
				type: [
					"release",
					"file",
					"repo"
				],
				tags: [
					"release",
					"file",
					"repo"
				],
				mode: props.mode,
				custom: true,
				removed: false
			}));
			async function testPreview() {
				const activeTarget = previewTarget.value;
				if (!activeTarget || !props.template.trim() || testing.value) return;
				testing.value = true;
				try {
					await downloadSource(testSourceItem.value, activeTarget);
					(0, _hutolu_core.showToast)(props.mode === "redirect" ? "已打开落地页" : "已开始下载", "success");
				} catch (error) {
					(0, _hutolu_core.showToast)("测试失败：" + String(error?.message || error), "error");
				} finally {
					testing.value = false;
				}
			}
			return (_ctx, _cache) => {
				return preview.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					key: 0,
					variant: "tonal",
					class: "d-flex align-center ga-3 pa-2"
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", _hoisted_1$9, [(0, vue.createElementVNode)("div", _hoisted_2$6, [(0, vue.createElementVNode)("span", _hoisted_3$4, " 预览 · " + (0, vue.toDisplayString)(props.mode === "redirect" ? "重定向" : "下载"), 1), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VMenu), { location: "top end" }, {
						activator: (0, vue.withCtx)(({ props: menuProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							"append-icon": (0, vue.unref)(mdiChevronDown),
							density: "default",
							link: "",
							"aria-label": "选择测试目标"
						}, menuProps), {
							default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("span", _hoisted_4$2, (0, vue.toDisplayString)(testTargetLabel.value), 1)]),
							_: 1
						}, 16, ["append-icon"])]),
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), null, {
							default: (0, vue.withCtx)(() => [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(testTargetOptions, (option) => {
								return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
									key: option.key,
									title: option.label,
									"prepend-icon": testTargetIcon(option.key),
									active: testTargetKey.value === option.key,
									color: "primary",
									disabled: !targetFor(option.key),
									onClick: ($event) => testTargetKey.value = option.key
								}, (0, vue.createSlots)({ _: 2 }, [testTargetKey.value === option.key ? {
									name: "append",
									fn: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
										variant: "elevated",
										color: "primary"
									}, {
										default: (0, vue.withCtx)(() => [..._cache[0] || (_cache[0] = [(0, vue.createTextVNode)("当前", -1)])]),
										_: 1
									})]),
									key: "0"
								} : void 0]), 1032, [
									"title",
									"prepend-icon",
									"active",
									"disabled",
									"onClick"
								]);
							}), 64))]),
							_: 1
						})]),
						_: 1
					})]), (0, vue.createElementVNode)("div", _hoisted_5$1, (0, vue.toDisplayString)(preview.value), 1)]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
						text: testTitle.value,
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
							icon: props.mode === "redirect" ? (0, vue.unref)(mdiLinkVariant) : (0, vue.unref)(mdiDownload),
							size: "small",
							density: "comfortable",
							color: "primary",
							loading: testing.value,
							disabled: !previewTarget.value || !props.template.trim(),
							"aria-label": props.mode === "redirect" ? "测试重定向" : "测试下载"
						}, tipProps, { onClick: testPreview }), null, 16, [
							"icon",
							"loading",
							"disabled",
							"aria-label"
						])]),
						_: 1
					}, 8, ["text"])]),
					_: 1
				})) : (0, vue.createCommentVNode)("", true);
			};
		}
	});
	var _hoisted_1$8 = { class: "d-flex flex-wrap ga-1" };
	var _hoisted_2$5 = { class: "d-flex flex-wrap ga-1" };
	var TypeModePicker_default = (0, vue.defineComponent)({
		__name: "TypeModePicker",
		props: {
			"types": { default: () => [] },
			"typesModifiers": {},
			"mode": { default: "download" },
			"modeModifiers": {}
		},
		emits: ["update:types", "update:mode"],
		setup(__props) {
			const types = (0, vue.useModel)(__props, "types");
			const mode = (0, vue.useModel)(__props, "mode");
			const typeOptions = [
				{
					key: "release",
					label: "Release"
				},
				{
					key: "file",
					label: "文件"
				},
				{
					key: "dir",
					label: "目录"
				},
				{
					key: "repo",
					label: "整仓"
				}
			];
			function toggleType(key) {
				const set = new Set(types.value);
				if (set.has(key)) set.delete(key);
				else set.add(key);
				types.value = [
					"release",
					"file",
					"dir",
					"repo"
				].filter((item) => set.has(item));
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, [(0, vue.createElementVNode)("div", null, [_cache[2] || (_cache[2] = (0, vue.createElementVNode)("div", { class: "text-caption mb-1" }, "应用类型", -1)), (0, vue.createElementVNode)("div", _hoisted_1$8, [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(typeOptions, (option) => {
					return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
						key: option.key,
						variant: types.value.includes(option.key) ? "elevated" : void 0,
						color: types.value.includes(option.key) ? "primary" : void 0,
						"aria-pressed": types.value.includes(option.key),
						onClick: ($event) => toggleType(option.key)
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.label), 1)]),
						_: 2
					}, 1032, [
						"variant",
						"color",
						"aria-pressed",
						"onClick"
					]);
				}), 64))])]), (0, vue.createElementVNode)("div", null, [_cache[5] || (_cache[5] = (0, vue.createElementVNode)("div", { class: "text-caption mb-1" }, "下载模式", -1)), (0, vue.createElementVNode)("div", _hoisted_2$5, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
					variant: mode.value === "download" ? "elevated" : void 0,
					color: mode.value === "download" ? "primary" : void 0,
					"aria-pressed": mode.value === "download",
					onClick: _cache[0] || (_cache[0] = ($event) => mode.value = "download")
				}, {
					default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)("下载", -1)])]),
					_: 1
				}, 8, [
					"variant",
					"color",
					"aria-pressed"
				]), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
					variant: mode.value === "redirect" ? "elevated" : void 0,
					color: mode.value === "redirect" ? "primary" : void 0,
					"aria-pressed": mode.value === "redirect",
					onClick: _cache[1] || (_cache[1] = ($event) => mode.value = "redirect")
				}, {
					default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)("重定向", -1)])]),
					_: 1
				}, 8, [
					"variant",
					"color",
					"aria-pressed"
				])])])], 64);
			};
		}
	});
	var _hoisted_1$7 = { class: "d-flex align-center ga-2 mb-2 text-caption text-medium-emphasis" };
	var _hoisted_2$4 = { class: "d-flex flex-wrap ga-1" };
	var _hoisted_3$3 = { class: "d-flex align-center justify-space-between ga-2" };
	var _hoisted_4$1 = { class: "text-subtitle-2" };
	var _hoisted_5 = { class: "text-caption text-medium-emphasis" };
	var _hoisted_6 = {
		class: "text-caption d-block",
		style: {
			"overflow-wrap": "anywhere",
			"max-height": "120px",
			"overflow": "auto"
		}
	};
	var _hoisted_7 = { class: "d-flex justify-end ga-1" };
	var UrlVariableField_default = (0, vue.defineComponent)({
		__name: "UrlVariableField",
		props: {
			modelValue: {},
			target: {}
		},
		emits: ["update:modelValue"],
		setup(__props, { emit: __emit }) {
			const props = __props;
			const emit = __emit;
			const open = (0, vue.ref)(false);
			const confirmOpen = (0, vue.ref)(false);
			const sticky = (0, vue.ref)(false);
			const active = (0, vue.ref)(null);
			const anchor = (0, vue.ref)(null);
			let closeTimer = 0;
			const variables = [
				{
					key: "repo.name",
					label: "仓库名"
				},
				{
					key: "repo.owner",
					label: "仓库所有者"
				},
				{
					key: "repo.page",
					label: "仓库首页"
				},
				{
					key: "repo.branch",
					label: "仓库当前分支"
				},
				{
					key: "repo.branchDefault",
					label: "仓库默认分支"
				},
				{
					key: "repo.ref",
					label: "当前 ref（分支 / 标签）"
				},
				{
					key: "release.tag",
					label: "Tag 名称"
				},
				{
					key: "release.name",
					label: "Release 标题"
				},
				{
					key: "release.page",
					label: "Release 页面"
				},
				{
					key: "file.name",
					label: "文件名"
				},
				{
					key: "file.dir",
					label: "目录"
				},
				{
					key: "file.size",
					label: "文件大小"
				},
				{
					key: "file.sha256",
					label: "文件 SHA256 哈希值"
				},
				{
					key: "file.url",
					label: "完整下载地址"
				},
				{
					key: "file.urlEnc",
					label: "URL 编码后的完整地址"
				},
				{
					key: "file.path",
					label: "完整路径"
				},
				{
					key: "file.host",
					label: "所在主机"
				},
				{
					key: "file.page",
					label: "资产所在页面"
				}
			];
			const groups = [
				{
					key: "repo",
					label: "仓库"
				},
				{
					key: "release",
					label: "Release"
				},
				{
					key: "file",
					label: "文件"
				}
			].map((group) => ({
				...group,
				items: variables.filter((item) => item.key.startsWith(group.key + "."))
			}));
			function valueOf(key) {
				if (!key) return "";
				if (!props.target) return "解析链接后显示";
				const [group, field] = key.split(".");
				return props.target.vars[group]?.[field] || "暂无内容";
			}
			const selectedValue = (0, vue.computed)(() => active.value ? valueOf(active.value.key) : "");
			function clearClose() {
				window.clearTimeout(closeTimer);
				closeTimer = 0;
			}
			function scheduleClose() {
				if (sticky.value) return;
				clearClose();
				closeTimer = window.setTimeout(() => {
					confirmOpen.value = false;
					active.value = null;
					anchor.value = null;
				}, 120);
			}
			function openConfirm(variable, element, pin) {
				clearClose();
				active.value = variable;
				anchor.value = element;
				sticky.value = pin;
				confirmOpen.value = true;
			}
			function hover(variable, event) {
				const element = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
				if (confirmOpen.value && sticky.value && active.value?.key === variable.key) return;
				openConfirm(variable, element, false);
			}
			function click(variable, event) {
				openConfirm(variable, event.currentTarget instanceof HTMLElement ? event.currentTarget : null, true);
			}
			function closeConfirm() {
				clearClose();
				confirmOpen.value = false;
				sticky.value = false;
				active.value = null;
				anchor.value = null;
			}
			function insertSelected() {
				const variable = active.value;
				if (variable) emit("update:modelValue", props.modelValue + "<" + variable.key + ">");
				closeConfirm();
			}
			(0, vue.onBeforeUnmount)(clearClose);
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, [
					(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextarea), {
						"model-value": props.modelValue,
						label: "地址模板",
						variant: "outlined",
						"max-rows": 11,
						"hide-details": "",
						"onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => emit("update:modelValue", $event))
					}, {
						"append-inner": (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
							text: open.value ? "收起变量" : "展开变量",
							location: "top",
							"content-class": "htl-tooltip",
							"open-delay": "250"
						}, {
							activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								slim: "",
								"min-width": "30",
								variant: open.value ? "elevated" : "flat",
								"aria-expanded": open.value,
								"aria-controls": "ui-source-vars",
								"aria-label": "展开或收起变量"
							}, tipProps, { onClick: _cache[0] || (_cache[0] = ($event) => open.value = !open.value) }), {
								default: (0, vue.withCtx)(() => [..._cache[3] || (_cache[3] = [(0, vue.createTextVNode)(" {} ", -1)])]),
								_: 1
							}, 16, ["variant", "aria-expanded"])]),
							_: 1
						}, 8, ["text"])]),
						_: 1
					}, 8, ["model-value"]),
					(0, vue.createVNode)((0, vue.unref)(vuetify_components.VExpandTransition), null, {
						default: (0, vue.withCtx)(() => [(0, vue.withDirectives)((0, vue.createVNode)((0, vue.unref)(vuetify_components.VCard), {
							id: "ui-source-vars",
							class: "pa-3",
							variant: "flat"
						}, {
							default: (0, vue.withCtx)(() => [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)((0, vue.unref)(groups), (group) => {
								return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", { key: group.key }, [(0, vue.createElementVNode)("div", _hoisted_1$7, [(0, vue.createElementVNode)("code", null, (0, vue.toDisplayString)(group.key), 1), (0, vue.createElementVNode)("span", null, (0, vue.toDisplayString)(group.label), 1)]), (0, vue.createElementVNode)("div", _hoisted_2$4, [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(group.items, (variable) => {
									return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
										key: variable.key,
										size: "small",
										variant: "tonal",
										onPointerenter: ($event) => hover(variable, $event),
										onPointerleave: scheduleClose,
										onClick: ($event) => click(variable, $event)
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)(" <" + (0, vue.toDisplayString)(variable.key) + "> ", 1)]),
										_: 2
									}, 1032, ["onPointerenter", "onClick"]);
								}), 128))])]);
							}), 128))]),
							_: 1
						}, 512), [[vue.vShow, open.value]])]),
						_: 1
					}),
					anchor.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VMenu), {
						key: 0,
						"model-value": confirmOpen.value,
						activator: anchor.value,
						location: "top end",
						offset: [0, 8],
						"open-on-click": false,
						"open-on-hover": false,
						"close-on-content-click": false,
						"onUpdate:modelValue": _cache[2] || (_cache[2] = (value) => {
							if (!value) closeConfirm();
						})
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VCard), {
							width: "264",
							variant: "flat",
							class: "pa-3 d-flex flex-column ga-2",
							onPointerenter: clearClose,
							onPointerleave: scheduleClose
						}, {
							default: (0, vue.withCtx)(() => [
								(0, vue.createElementVNode)("div", _hoisted_3$3, [(0, vue.createElementVNode)("div", _hoisted_4$1, [(0, vue.createElementVNode)("code", null, "<" + (0, vue.toDisplayString)(active.value?.key) + ">", 1)]), (0, vue.createElementVNode)("span", _hoisted_5, (0, vue.toDisplayString)(active.value?.label), 1)]),
								(0, vue.createVNode)((0, vue.unref)(vuetify_components.VSheet), {
									color: "surface-variant",
									class: "pa-2 rounded"
								}, {
									default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("code", _hoisted_6, (0, vue.toDisplayString)(selectedValue.value), 1)]),
									_: 1
								}),
								_cache[6] || (_cache[6] = (0, vue.createElementVNode)("div", { class: "text-caption text-medium-emphasis" }, "插入后会追加到地址模板末尾", -1)),
								(0, vue.createElementVNode)("div", _hoisted_7, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), { onClick: closeConfirm }, {
									default: (0, vue.withCtx)(() => [..._cache[4] || (_cache[4] = [(0, vue.createTextVNode)("取消", -1)])]),
									_: 1
								}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
									color: "primary",
									"prepend-icon": (0, vue.unref)(mdiPlus),
									onClick: insertSelected
								}, {
									default: (0, vue.withCtx)(() => [..._cache[5] || (_cache[5] = [(0, vue.createTextVNode)("插入", -1)])]),
									_: 1
								}, 8, ["prepend-icon"])])
							]),
							_: 1
						})]),
						_: 1
					}, 8, ["model-value", "activator"])) : (0, vue.createCommentVNode)("", true)
				], 64);
			};
		}
	});
	var _hoisted_1$6 = { class: "d-flex align-center justify-space-between ga-2 mb-3" };
	var _hoisted_2$3 = { class: "text-subtitle-1" };
	var _hoisted_3$2 = { class: "d-flex flex-column ga-3" };
	var SourceFormSheet_default = (0, vue.defineComponent)({
		__name: "SourceFormSheet",
		props: {
			modelValue: { type: Boolean },
			item: {}
		},
		emits: ["update:modelValue", "save"],
		setup(__props, { emit: __emit }) {
			const props = __props;
			const emit = __emit;
			const title = (0, vue.ref)("");
			const url = (0, vue.ref)("");
			const type = (0, vue.ref)([
				"release",
				"file",
				"repo"
			]);
			const mode = (0, vue.ref)("download");
			(0, vue.watch)(() => props.modelValue, (open) => {
				if (!open) return;
				title.value = props.item?.title || "";
				url.value = props.item?.template || "";
				type.value = props.item?.tags?.length ? [...props.item.tags] : [
					"release",
					"file",
					"repo"
				];
				mode.value = props.item?.mode || "download";
			});
			function submit() {
				emit("save", {
					title: title.value,
					url: url.value,
					type: type.value,
					mode: mode.value
				});
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBottomSheet), {
					"model-value": props.modelValue,
					"max-height": "82vh",
					contained: "",
					"onUpdate:modelValue": _cache[5] || (_cache[5] = (open) => emit("update:modelValue", open))
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VCard), {
						class: "pa-4",
						variant: "flat"
					}, {
						default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", _hoisted_1$6, [(0, vue.createElementVNode)("div", _hoisted_2$3, (0, vue.toDisplayString)(props.item ? "编辑加速源" : "新建加速源"), 1), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
							text: "关闭",
							location: "top",
							"content-class": "htl-tooltip",
							"open-delay": "250"
						}, {
							activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								icon: (0, vue.unref)(mdiClose),
								size: "small",
								density: "comfortable",
								"aria-label": "关闭"
							}, tipProps, { onClick: _cache[0] || (_cache[0] = ($event) => emit("update:modelValue", false)) }), null, 16, ["icon"])]),
							_: 1
						})]), (0, vue.createElementVNode)("div", _hoisted_3$2, [
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextField), {
								modelValue: title.value,
								"onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => title.value = $event),
								label: "名称",
								variant: "outlined",
								"hide-details": ""
							}, null, 8, ["modelValue"]),
							(0, vue.createVNode)(UrlVariableField_default, {
								modelValue: url.value,
								"onUpdate:modelValue": _cache[2] || (_cache[2] = ($event) => url.value = $event),
								target: (0, vue.unref)(target)
							}, null, 8, ["modelValue", "target"]),
							(0, vue.createVNode)(SourcePreviewCard_default, {
								template: url.value,
								mode: mode.value
							}, null, 8, ["template", "mode"]),
							(0, vue.createVNode)(TypeModePicker_default, {
								types: type.value,
								"onUpdate:types": _cache[3] || (_cache[3] = ($event) => type.value = $event),
								mode: mode.value,
								"onUpdate:mode": _cache[4] || (_cache[4] = ($event) => mode.value = $event)
							}, null, 8, ["types", "mode"]),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
								color: "primary",
								block: "",
								size: "default",
								onClick: submit
							}, {
								default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(props.item ? "保存" : "添加"), 1)]),
								_: 1
							})
						])]),
						_: 1
					})]),
					_: 1
				}, 8, ["model-value"]);
			};
		}
	});
	var _hoisted_1$5 = {
		class: "text-truncate",
		style: { "min-width": "0" }
	};
	var SourceRow_default = (0, vue.defineComponent)({
		__name: "SourceRow",
		props: {
			item: {},
			latency: {},
			testingMap: {},
			hasTarget: { type: Boolean }
		},
		emits: [
			"toggle",
			"test",
			"edit",
			"remove",
			"restore"
		],
		setup(__props, { emit: __emit }) {
			const props = __props;
			const emit = __emit;
			let moreEl = null;
			function setMoreEl(el) {
				const node = el?.$el ?? el;
				moreEl = node instanceof HTMLElement ? node : null;
			}
			const value = (0, vue.computed)(() => props.latency[props.item.template]);
			const testing = (0, vue.computed)(() => !!props.testingMap[props.item.template]);
			const hint = (0, vue.computed)(() => {
				if (!props.hasTarget) return "请先在信息页解析链接";
				if (testing.value) return "正在测速";
				return value.value != null ? "点击重新测速" : "点击测速";
			});
			const latencyText = (0, vue.computed)(() => value.value != null ? _hutolu_core.latency.format(value.value) : "测速");
			async function askRemove() {
				await new Promise((resolve) => setTimeout(resolve, 0));
				if (await (0, _hutolu_core.confirmAction)(props.item.custom ? "将永久删除这个自定义加速源，无法恢复。" : "将从列表中移除，可在“可恢复”中找回。", {
					title: "删除加速源？",
					confirmText: "删除",
					cancelText: "取消",
					confirmColor: "error",
					confirmIcon: "M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z",
					anchor: moreEl
				})) emit("remove", props.item);
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
					lines: "one",
					active: !__props.item.disabled && !__props.item.removed,
					class: (0, vue.normalizeClass)({ "text-medium-emphasis": __props.item.disabled || __props.item.removed }),
					onClick: _cache[5] || (_cache[5] = ($event) => emit("toggle", __props.item))
				}, {
					append: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", {
						class: "d-flex align-center ga-1",
						onClick: _cache[4] || (_cache[4] = (0, vue.withModifiers)(() => {}, ["stop"]))
					}, [!__props.item.removed ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VTooltip), {
						key: 0,
						text: hint.value,
						location: "top",
						"content-class": "htl-tooltip",
						"open-delay": "250"
					}, {
						activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), (0, vue.mergeProps)({
							variant: "tonal",
							color: (0, vue.unref)(latencyColor)(value.value),
							disabled: !__props.hasTarget || testing.value
						}, tipProps, { onClick: _cache[0] || (_cache[0] = (0, vue.withModifiers)(($event) => emit("test", __props.item), ["stop"])) }), (0, vue.createSlots)({
							default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)(" " + (0, vue.toDisplayString)(latencyText.value), 1)]),
							_: 2
						}, [testing.value ? {
							name: "prepend",
							fn: (0, vue.withCtx)(() => [_cache[7] || (_cache[7] = (0, vue.createElementVNode)("span", { class: "htl-spinner" }, null, -1))]),
							key: "0"
						} : void 0]), 1040, ["color", "disabled"])]),
						_: 1
					}, 8, ["text"])) : (0, vue.createCommentVNode)("", true), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VMenu), { location: "bottom end" }, {
						activator: (0, vue.withCtx)(({ props: menuProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VTooltip), {
							text: "更多操作",
							location: "top",
							"content-class": "htl-tooltip",
							"open-delay": "250"
						}, {
							activator: (0, vue.withCtx)(({ props: tipProps }) => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), (0, vue.mergeProps)({
								ref: setMoreEl,
								class: "ui-more-btn",
								"data-template": __props.item.template,
								"aria-label": "更多",
								icon: (0, vue.unref)(mdiDotsHorizontal),
								size: "small",
								density: "comfortable"
							}, {
								...menuProps,
								...tipProps
							}, { onClick: _cache[1] || (_cache[1] = (0, vue.withModifiers)(() => {}, ["stop"])) }), null, 16, ["data-template", "icon"])]),
							_: 2
						}, 1024)]),
						default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), null, {
							default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItem), {
								title: "编辑",
								"prepend-icon": (0, vue.unref)(mdiPencil),
								onClick: _cache[2] || (_cache[2] = ($event) => emit("edit", __props.item))
							}, null, 8, ["prepend-icon"]), __props.item.removed ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
								key: 0,
								title: "恢复",
								"prepend-icon": (0, vue.unref)(mdiRestore),
								onClick: _cache[3] || (_cache[3] = ($event) => emit("restore", __props.item))
							}, null, 8, ["prepend-icon"])) : ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
								key: 1,
								title: "删除",
								"prepend-icon": (0, vue.unref)(mdiDelete),
								class: "htl-item-danger",
								onClick: askRemove
							}, null, 8, ["prepend-icon"]))]),
							_: 1
						})]),
						_: 1
					})])]),
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), { class: "d-flex align-center ga-2" }, {
						default: (0, vue.withCtx)(() => [
							(0, vue.createElementVNode)("span", _hoisted_1$5, (0, vue.toDisplayString)(__props.item.title), 1),
							(0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
								class: "flex-shrink-0",
								variant: "tonal",
								color: __props.item.mode === "redirect" ? "secondary" : "primary"
							}, {
								default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(__props.item.mode === "redirect" ? "重定向" : "下载"), 1)]),
								_: 1
							}, 8, ["color"]),
							__props.item.custom ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
								key: 0,
								class: "flex-shrink-0",
								variant: "tonal"
							}, {
								default: (0, vue.withCtx)(() => [..._cache[6] || (_cache[6] = [(0, vue.createTextVNode)("自定义", -1)])]),
								_: 1
							})) : (0, vue.createCommentVNode)("", true)
						]),
						_: 1
					}), (0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemSubtitle), null, {
						default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(__props.item.template), 1)]),
						_: 1
					})]),
					_: 1
				}, 8, ["active", "class"]);
			};
		}
	});
	var SourceList_default = (0, vue.defineComponent)({
		__name: "SourceList",
		props: {
			items: {},
			latency: {},
			testingMap: {},
			hasTarget: { type: Boolean }
		},
		emits: [
			"toggle",
			"test",
			"edit",
			"remove",
			"restore",
			"reset"
		],
		setup(__props, { emit: __emit }) {
			const emit = __emit;
			return (_ctx, _cache) => {
				return __props.items.length ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), {
					key: 0,
					variant: "flat",
					class: "htl-pick-list htl-pick-list--success overflow-hidden"
				}, {
					default: (0, vue.withCtx)(() => [(0, vue.createElementVNode)("div", null, [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(__props.items, (item) => {
						return (0, vue.openBlock)(), (0, vue.createBlock)(SourceRow_default, {
							key: item.template,
							item,
							latency: __props.latency,
							"testing-map": __props.testingMap,
							"has-target": __props.hasTarget,
							onToggle: _cache[0] || (_cache[0] = ($event) => emit("toggle", $event)),
							onTest: _cache[1] || (_cache[1] = ($event) => emit("test", $event)),
							onEdit: _cache[2] || (_cache[2] = ($event) => emit("edit", $event)),
							onRemove: _cache[3] || (_cache[3] = ($event) => emit("remove", $event)),
							onRestore: _cache[4] || (_cache[4] = ($event) => emit("restore", $event))
						}, null, 8, [
							"item",
							"latency",
							"testing-map",
							"has-target"
						]);
					}), 128))])]),
					_: 1
				})) : ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VEmptyState), {
					key: 1,
					icon: (0, vue.unref)(mdiFilterVariant),
					title: "没有符合条件的来源",
					text: "放宽筛选条件，或清空关键词"
				}, {
					actions: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
						color: "primary",
						onClick: _cache[5] || (_cache[5] = ($event) => emit("reset"))
					}, {
						default: (0, vue.withCtx)(() => [..._cache[6] || (_cache[6] = [(0, vue.createTextVNode)("查看全部", -1)])]),
						_: 1
					})]),
					_: 1
				}, 8, ["icon"]));
			};
		}
	});
	var _hoisted_1$4 = { class: "htl-page-fill d-flex flex-column ga-2" };
	var _hoisted_2$2 = { class: "htl-sticky-head" };
	var _hoisted_3$1 = { class: "htl-fab-layer" };
	var ManagePage_default = (0, vue.defineComponent)({
		__name: "ManagePage",
		setup(__props) {
			const expanded = (0, vue.ref)(false);
			const keyword = (0, vue.ref)("");
			const modeFilter = (0, vue.ref)("all");
			const statusFilter = (0, vue.ref)("all");
			const typeFilter = (0, vue.ref)("all");
			const originFilter = (0, vue.ref)("all");
			const sheetOpen = (0, vue.ref)(false);
			const sheetItem = (0, vue.ref)(null);
			const filtered = (0, vue.computed)(() => {
				const query = keyword.value.trim().toLowerCase();
				return sources.value.filter((item) => {
					if (query && !(item.title + " " + item.template).toLowerCase().includes(query)) return false;
					if (typeFilter.value !== "all" && !item.tags.includes(typeFilter.value)) return false;
					if (modeFilter.value === "redirect" && item.mode !== "redirect") return false;
					if (modeFilter.value === "download" && item.mode === "redirect") return false;
					if (statusFilter.value === "enabled" && (item.disabled || item.removed)) return false;
					if (statusFilter.value === "disabled" && (!item.disabled || item.removed)) return false;
					if (statusFilter.value === "removed" && !item.removed) return false;
					if (originFilter.value === "custom" && !item.custom) return false;
					if (originFilter.value === "builtin" && item.custom) return false;
					return true;
				});
			});
			const frozenOrder = (0, vue.shallowRef)(null);
			const list = (0, vue.computed)(() => {
				const items = filtered.value;
				const order = frozenOrder.value;
				if (!order) return sortByLatency(items);
				return items.slice().sort((left, right) => (order.get(left.template) ?? 0) - (order.get(right.template) ?? 0));
			});
			(0, vue.watch)(testing, (on) => {
				if (!on) {
					frozenOrder.value = null;
					return;
				}
				const order = new Map();
				list.value.forEach((item, index) => order.set(item.template, index));
				frozenOrder.value = order;
			});
			const summary = (0, vue.computed)(() => "共 " + sources.value.length + " 个来源 · 当前 " + list.value.length + " · 已禁用 " + prefs.disabled.length + " · 已移除 " + prefs.removed.length);
			const fabActions = (0, vue.computed)(() => [{
				key: "test",
				icon: mdiSpeedometer,
				label: "延迟测试",
				color: "secondary",
				loading: testing.value,
				onClick: () => {
					testAll();
				}
			}, {
				key: "create",
				icon: mdiPlus,
				label: "新建加速源",
				color: "primary",
				onClick: () => openSheet(null)
			}]);
			function openSheet(item) {
				sheetItem.value = item;
				sheetOpen.value = true;
			}
			function saveSheet(payload) {
				const editing = !!sheetItem.value;
				if (!(sheetItem.value ? updateSource(sheetItem.value, payload) : addCustomSource(payload))) return;
				sheetOpen.value = false;
				(0, _hutolu_core.showToast)(editing ? "已保存加速源" : "已添加加速源", "success");
			}
			function toggle(item) {
				if (item.removed) return;
				toggleSource(item, item.disabled);
			}
			function removeItem(item) {
				const custom = item.custom;
				removeSource(item);
				(0, _hutolu_core.showToast)(custom ? "已删除 " + item.title : "已移除 " + item.title, "success");
			}
			function restoreItem(item) {
				restoreSource(item);
				(0, _hutolu_core.showToast)("已恢复 " + item.title, "success");
			}
			function resetFilters() {
				modeFilter.value = "all";
				statusFilter.value = "all";
				typeFilter.value = "all";
				originFilter.value = "all";
				keyword.value = "";
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1$4, [
					(0, vue.createElementVNode)("div", _hoisted_2$2, [(0, vue.createVNode)(SourceFilters_default, {
						expanded: expanded.value,
						"onUpdate:expanded": _cache[0] || (_cache[0] = ($event) => expanded.value = $event),
						keyword: keyword.value,
						"onUpdate:keyword": _cache[1] || (_cache[1] = ($event) => keyword.value = $event),
						status: statusFilter.value,
						"onUpdate:status": _cache[2] || (_cache[2] = ($event) => statusFilter.value = $event),
						mode: modeFilter.value,
						"onUpdate:mode": _cache[3] || (_cache[3] = ($event) => modeFilter.value = $event),
						type: typeFilter.value,
						"onUpdate:type": _cache[4] || (_cache[4] = ($event) => typeFilter.value = $event),
						origin: originFilter.value,
						"onUpdate:origin": _cache[5] || (_cache[5] = ($event) => originFilter.value = $event),
						summary: summary.value
					}, null, 8, [
						"expanded",
						"keyword",
						"status",
						"mode",
						"type",
						"origin",
						"summary"
					])]),
					(0, vue.createVNode)(SourceList_default, {
						items: list.value,
						latency: (0, vue.unref)(latency$1),
						"testing-map": (0, vue.unref)(testingMap),
						"has-target": !!(0, vue.unref)(target),
						onToggle: toggle,
						onTest: (0, vue.unref)(testSource),
						onEdit: openSheet,
						onRemove: removeItem,
						onRestore: restoreItem,
						onReset: resetFilters
					}, null, 8, [
						"items",
						"latency",
						"testing-map",
						"has-target",
						"onTest"
					]),
					(0, vue.createElementVNode)("div", _hoisted_3$1, [(0, vue.createVNode)((0, vue.unref)(_hutolu_core.FabMenu), { actions: fabActions.value }, null, 8, ["actions"])]),
					(0, vue.createVNode)(SourceFormSheet_default, {
						modelValue: sheetOpen.value,
						"onUpdate:modelValue": _cache[6] || (_cache[6] = ($event) => sheetOpen.value = $event),
						item: sheetItem.value,
						onSave: saveSheet
					}, null, 8, ["modelValue", "item"])
				]);
			};
		}
	});
	var _hoisted_1$3 = { class: "d-flex flex-wrap ga-2" };
	var BackupCard_default = (0, vue.defineComponent)({
		__name: "BackupCard",
		setup(__props) {
			const fileInput = (0, vue.ref)(null);
			const working = (0, vue.ref)("");
			async function downloadConfig() {
				if (working.value) return;
				working.value = "export";
				(0, _hutolu_core.beginProgress)({ title: "正在导出配置…" });
				await new Promise((resolve) => setTimeout(resolve, 0));
				try {
					const blob = new Blob([exportConfig()], { type: "application/json" });
					const url = URL.createObjectURL(blob);
					const date = new Date();
					const stamp = date.getFullYear() + String(date.getMonth() + 1).padStart(2, "0") + String(date.getDate()).padStart(2, "0");
					const link = document.createElement("a");
					link.href = url;
					link.download = PACKAGE.slug + "-" + stamp + ".json";
					document.body.append(link);
					link.click();
					link.remove();
					setTimeout(() => URL.revokeObjectURL(url), 3e4);
					(0, _hutolu_core.showToast)("配置已导出", "success");
				} catch (error) {
					(0, _hutolu_core.showToast)("导出失败：" + String(error?.message || error), "error");
				} finally {
					(0, _hutolu_core.endProgress)();
					working.value = "";
				}
			}
			async function restore(event) {
				const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
				if (!await (0, _hutolu_core.confirmAction)("自定义源、标签与测试地址会一并清空。", {
					title: "恢复默认配置？",
					confirmText: "确认恢复",
					cancelText: "取消",
					confirmColor: "error",
					confirmIcon: "M12.5,8C9.85,8 7.45,9 5.6,10.6L2,7V16H11L7.38,12.38C8.77,11.22 10.54,10.5 12.5,10.5C16.04,10.5 19.05,12.81 20.1,16L22.47,15.22C21.08,11.03 17.15,8 12.5,8Z",
					anchor
				})) return;
				working.value = "restore";
				(0, _hutolu_core.beginProgress)({ title: "正在恢复默认配置…" });
				await new Promise((resolve) => setTimeout(resolve, 0));
				try {
					resetPrefs();
					(0, _hutolu_core.showToast)("已恢复默认配置", "success");
				} catch (error) {
					(0, _hutolu_core.showToast)("恢复失败：" + String(error?.message || error), "error");
				} finally {
					(0, _hutolu_core.endProgress)();
					working.value = "";
				}
			}
			function triggerImport() {
				if (!working.value) fileInput.value?.click();
			}
			async function onFile(event) {
				const input = event.target;
				const file = input.files?.[0];
				if (!file) return;
				working.value = "import";
				(0, _hutolu_core.beginProgress)({ title: "正在导入配置…" });
				try {
					importConfig(await file.text());
				} catch (error) {
					(0, _hutolu_core.showToast)("导入失败：" + String(error?.message || error), "error");
				} finally {
					(0, _hutolu_core.endProgress)();
					working.value = "";
					input.value = "";
				}
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), { class: "pa-3 d-flex flex-column ga-2" }, {
					default: (0, vue.withCtx)(() => [_cache[3] || (_cache[3] = (0, vue.createElementVNode)("div", { class: "text-subtitle-1" }, "配置备份", -1)), (0, vue.createElementVNode)("div", _hoisted_1$3, [
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
							color: "primary",
							size: "default",
							"prepend-icon": (0, vue.unref)(mdiDownload),
							loading: working.value === "export",
							onClick: downloadConfig
						}, {
							default: (0, vue.withCtx)(() => [..._cache[0] || (_cache[0] = [(0, vue.createTextVNode)("导出", -1)])]),
							_: 1
						}, 8, ["prepend-icon", "loading"]),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
							color: "secondary",
							size: "default",
							"prepend-icon": (0, vue.unref)(mdiUpload),
							loading: working.value === "import",
							onClick: triggerImport
						}, {
							default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)("导入", -1)])]),
							_: 1
						}, 8, ["prepend-icon", "loading"]),
						(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
							color: "error",
							size: "default",
							loading: working.value === "restore",
							"prepend-icon": (0, vue.unref)(mdiUndo),
							onClick: restore
						}, {
							default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)("恢复默认配置", -1)])]),
							_: 1
						}, 8, ["loading", "prepend-icon"]),
						(0, vue.createElementVNode)("input", {
							ref_key: "fileInput",
							ref: fileInput,
							type: "file",
							accept: ".json,application/json",
							hidden: "",
							onChange: onFile
						}, null, 544)
					])]),
					_: 1
				});
			};
		}
	});
	var _hoisted_1$2 = { class: "d-flex align-center ga-2" };
	var _hoisted_2$1 = {
		class: "d-flex flex-wrap ga-2",
		role: "group",
		"aria-label": "文件类型"
	};
	var _hoisted_3 = {
		key: 0,
		class: "d-flex align-center ga-2 text-caption text-medium-emphasis"
	};
	var _hoisted_4 = ["aria-disabled"];
	var LOCKED_MODE = "gm";
	var DownloadCard_default = (0, vue.defineComponent)({
		__name: "DownloadCard",
		setup(__props) {
			const icons = {
				tab: mdiOpenInNew,
				direct: mdiDownload,
				gm: mdiTrayArrowDown,
				memory: mdiMemory
			};
			const types = [
				{
					key: "release",
					label: "发行版"
				},
				{
					key: "file",
					label: "单文件"
				},
				{
					key: "dir",
					label: "目录"
				},
				{
					key: "repo",
					label: "整仓归档"
				}
			];
			const activeType = (0, vue.ref)("release");
			const locked = (0, vue.computed)(() => activeType.value === "dir");
			function tagOf(mode) {
				if (locked.value) return mode === LOCKED_MODE ? "固定" : "";
				const index = (downloadPlans.value[activeType.value] || []).indexOf(mode);
				return index === 0 ? "主要" : index === 1 ? "兜底" : "";
			}
			function pick(mode) {
				if (locked.value) return;
				toggleDownloadMode(activeType.value, mode);
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), { class: "pa-3 d-flex flex-column ga-2" }, {
					default: (0, vue.withCtx)(() => [
						(0, vue.createElementVNode)("div", _hoisted_1$2, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiTrayArrowDown) }, null, 8, ["icon"]), _cache[0] || (_cache[0] = (0, vue.createElementVNode)("span", { class: "text-subtitle-1" }, "下载方式", -1))]),
						_cache[2] || (_cache[2] = (0, vue.createElementVNode)("div", { class: "text-caption text-medium-emphasis" }, " 请根据实际情况选用合适的下载策略 ", -1)),
						(0, vue.createElementVNode)("div", _hoisted_2$1, [((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(types, (item) => {
							return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VChip), {
								key: item.key,
								size: "small",
								density: "default",
								variant: activeType.value === item.key ? "elevated" : void 0,
								color: activeType.value === item.key ? "primary" : void 0,
								"aria-pressed": activeType.value === item.key,
								onClick: ($event) => activeType.value = item.key
							}, {
								default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(item.label), 1)]),
								_: 2
							}, 1032, [
								"variant",
								"color",
								"aria-pressed",
								"onClick"
							]);
						}), 64))]),
						locked.value ? ((0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_3, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), {
							icon: (0, vue.unref)(mdiLockOutline),
							size: "16"
						}, null, 8, ["icon"]), _cache[1] || (_cache[1] = (0, vue.createElementVNode)("span", null, "目录打包下载因其特殊实现方式，此策略暂不支持更改", -1))])) : (0, vue.createCommentVNode)("", true),
						(0, vue.createElementVNode)("div", {
							role: "group",
							"aria-label": "下载方式",
							"aria-disabled": locked.value || void 0
						}, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VList), {
							class: "py-0 htl-pick-list",
							density: "compact"
						}, {
							default: (0, vue.withCtx)(() => [((0, vue.openBlock)(true), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)((0, vue.unref)(_hutolu_core.downloadModes), (option) => {
								return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItem), {
									key: option.value,
									lines: tagOf(option.value) ? "two" : "one",
									role: "checkbox",
									active: !!tagOf(option.value),
									"aria-checked": !!tagOf(option.value),
									disabled: locked.value,
									onClick: ($event) => pick(option.value)
								}, {
									prepend: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: icons[option.value] }, null, 8, ["icon"])]),
									append: (0, vue.withCtx)(() => [tagOf(option.value) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VChip), {
										key: 0,
										size: "small",
										variant: "tonal",
										color: tagOf(option.value) === "兜底" ? void 0 : "primary"
									}, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(tagOf(option.value)), 1)]),
										_: 2
									}, 1032, ["color"])) : (0, vue.createCommentVNode)("", true)]),
									default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VListItemTitle), null, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.title), 1)]),
										_: 2
									}, 1024), tagOf(option.value) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VListItemSubtitle), { key: 0 }, {
										default: (0, vue.withCtx)(() => [(0, vue.createTextVNode)((0, vue.toDisplayString)(option.hint), 1)]),
										_: 2
									}, 1024)) : (0, vue.createCommentVNode)("", true)]),
									_: 2
								}, 1032, [
									"lines",
									"active",
									"aria-checked",
									"disabled",
									"onClick"
								]);
							}), 128))]),
							_: 1
						})], 8, _hoisted_4)
					]),
					_: 1
				});
			};
		}
	});
	var _hoisted_1$1 = { class: "d-flex align-center ga-2" };
	var _hoisted_2 = { class: "d-flex flex-wrap ga-2" };
	var ProbeCard_default = (0, vue.defineComponent)({
		__name: "ProbeCard",
		setup(__props) {
			const probes = [
				{
					key: "release",
					label: "Release 资产"
				},
				{
					key: "file",
					label: "单文件 / Raw"
				},
				{
					key: "repo",
					label: "整仓"
				}
			];
			const dirty = (0, vue.computed)(() => probes.some((item) => String(prefs.settings.probes[item.key] || "").trim() !== String(PACKAGE.settings.probes[item.key] || "").trim()));
			function saveAll() {
				try {
					probes.forEach((item) => setProbe(item.key, prefs.settings.probes[item.key] || ""));
					(0, _hutolu_core.showToast)("延迟探针已保存", "success");
				} catch (error) {
					(0, _hutolu_core.showToast)("保存失败：" + String(error?.message || error), "error");
				}
			}
			async function restoreDefault(event) {
				const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
				if (!await (0, _hutolu_core.confirmAction)("将延迟探针恢复为默认地址？", {
					title: "恢复默认延迟探针？",
					confirmText: "恢复默认",
					cancelText: "取消",
					confirmColor: "error",
					confirmIcon: "M12.5,8C9.85,8 7.45,9 5.6,10.6L2,7V16H11L7.38,12.38C8.77,11.22 10.54,10.5 12.5,10.5C16.04,10.5 19.05,12.81 20.1,16L22.47,15.22C21.08,11.03 17.15,8 12.5,8Z",
					anchor
				})) return;
				try {
					probes.forEach((item) => setProbe(item.key, PACKAGE.settings.probes[item.key] || ""));
					(0, _hutolu_core.showToast)("已恢复默认延迟探针", "success");
				} catch (error) {
					(0, _hutolu_core.showToast)("恢复失败：" + String(error?.message || error), "error");
				}
			}
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VCard), { class: "pa-3 d-flex flex-column ga-3" }, {
					default: (0, vue.withCtx)(() => [
						(0, vue.createElementVNode)("div", _hoisted_1$1, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VIcon), { icon: (0, vue.unref)(mdiLightningBolt) }, null, 8, ["icon"]), _cache[0] || (_cache[0] = (0, vue.createElementVNode)("span", { class: "text-subtitle-1" }, "延迟探针", -1))]),
						((0, vue.openBlock)(), (0, vue.createElementBlock)(vue.Fragment, null, (0, vue.renderList)(probes, (item) => {
							return (0, vue.createVNode)((0, vue.unref)(vuetify_components.VTextarea), {
								key: item.key,
								modelValue: (0, vue.unref)(prefs).settings.probes[item.key],
								"onUpdate:modelValue": ($event) => (0, vue.unref)(prefs).settings.probes[item.key] = $event,
								label: item.label,
								variant: "outlined",
								"hide-details": "",
								onBlur: ($event) => (0, vue.unref)(setProbe)(item.key, (0, vue.unref)(prefs).settings.probes[item.key] || "")
							}, null, 8, [
								"modelValue",
								"onUpdate:modelValue",
								"label",
								"onBlur"
							]);
						}), 64)),
						(0, vue.createElementVNode)("div", _hoisted_2, [(0, vue.createVNode)((0, vue.unref)(vuetify_components.VBtn), {
							color: "primary",
							size: "default",
							onClick: saveAll
						}, {
							default: (0, vue.withCtx)(() => [..._cache[1] || (_cache[1] = [(0, vue.createTextVNode)("保存", -1)])]),
							_: 1
						}), dirty.value ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(vuetify_components.VBtn), {
							key: 0,
							color: "error",
							size: "default",
							"prepend-icon": (0, vue.unref)(mdiUndo),
							onClick: restoreDefault
						}, {
							default: (0, vue.withCtx)(() => [..._cache[2] || (_cache[2] = [(0, vue.createTextVNode)(" 恢复默认探针 ", -1)])]),
							_: 1
						}, 8, ["prepend-icon"])) : (0, vue.createCommentVNode)("", true)])
					]),
					_: 1
				});
			};
		}
	});
	var _hoisted_1 = { class: "pt-3 d-flex flex-column ga-3" };
	var SettingsPage_default = (0, vue.defineComponent)({
		__name: "SettingsPage",
		setup(__props) {
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createElementBlock)("div", _hoisted_1, [
					(0, vue.createVNode)(ProbeCard_default),
					(0, vue.createVNode)(DownloadCard_default),
					(0, vue.createVNode)(BackupCard_default)
				]);
			};
		}
	});
	var { panelPageList, autoCheckOnAbout, checkForUpdates, setDonateMode, adItem } = (0, _hutolu_core.createStandardPages)({
		gate,
		scene,
		authUntil,
		graceUntil,
		canSkip,
		blocked,
		obtain,
		configs,
		banner,
		submitGate,
		retryGate,
		continueGate,
		skipGate,
		syncConfig
	}, {
		pages: () => [
			{
				key: "info",
				label: "信息",
				component: InfoPage_default
			},
			{
				key: "accel",
				label: "加速",
				component: AccelPage_default
			},
			{
				key: "manage",
				label: "整理",
				component: ManagePage_default
			},
			{
				key: "settings",
				label: "设置",
				component: SettingsPage_default
			}
		],
		aboutLinks: () => PACKAGE.links,
		refreshOnCheck: refreshConfig,
		slug: PACKAGE.slug,
		title: _hutolu_core.META.title || "Github 下载扩展",
		version: _hutolu_core.META.version || "0.0.5",
		identity: PACKAGE.identity,
		description: PACKAGE.description,
		brand: "github",
		icon: "data:image/svg+xml," + encodeURIComponent(icon_default),
		started,
		prefs,
		save,
		checkUpdate: (channel) => checkUpdate(channel)
	});
	var THEME_KEY = "hutolu-GithubDownloadExt-theme-v1";
	var App_default = (0, vue.defineComponent)({
		__name: "App",
		setup(__props) {
			function readTheme() {
				const stored = (0, _hutolu_core.readValue)(THEME_KEY, null);
				if (stored === "light" || stored === "dark" || stored === "auto") return stored;
				return "auto";
			}
			const adExpanded = (0, vue.ref)(false);
			let stopTheme = null;
			const title = _hutolu_core.META.title || "Github 下载扩展";
			const version = _hutolu_core.META.version || "0.0.5";
			const adBanner = (0, vue.computed)(() => adItem.value);
			const runAdAction = (0, _hutolu_core.usePromoAction)(adBanner, {
				donate: (mode) => {
					setDonateMode(mode);
					(0, _hutolu_core.setPage)("about");
				},
				about: () => (0, _hutolu_core.setPage)("about"),
				update: checkForUpdates
			});
			(0, vue.watch)(started, (value) => {
				if (value && _hutolu_core.panel.page === "start") (0, _hutolu_core.setPage)("accel");
			});
			(0, vue.watch)(() => _hutolu_core.panel.page, autoCheckOnAbout);
			(0, vue.onMounted)(() => {
				initGate();
				stopTheme = (0, _hutolu_core.configureTheme)({
					read: readTheme,
					write: (value) => (0, _hutolu_core.writeValue)(THEME_KEY, value)
				});
			});
			(0, vue.onBeforeUnmount)(() => stopTheme?.());
			return (_ctx, _cache) => {
				return (0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(_hutolu_core.PanelShell), {
					title: (0, vue.unref)(title),
					version: (0, vue.unref)(version),
					theme: (0, vue.unref)(_hutolu_core.themeState).preference,
					"onUpdate:theme": (0, vue.unref)(_hutolu_core.applyTheme),
					onClose: (0, vue.unref)(_hutolu_core.closePanel)
				}, {
					overlays: (0, vue.withCtx)(() => [
						(0, vue.createVNode)((0, vue.unref)(_hutolu_core.TaskProgress)),
						(0, vue.createVNode)((0, vue.unref)(_hutolu_core.ToastHost)),
						(0, vue.createVNode)((0, vue.unref)(_hutolu_core.ConfirmHost)),
						(0, vue.createVNode)(DownloadSheet_default)
					]),
					footer: (0, vue.withCtx)(() => [(0, vue.unref)(started) ? ((0, vue.openBlock)(), (0, vue.createBlock)((0, vue.unref)(_hutolu_core.PromoAd), {
						key: 0,
						expanded: adExpanded.value,
						"onUpdate:expanded": _cache[0] || (_cache[0] = ($event) => adExpanded.value = $event),
						banner: adBanner.value,
						onAction: (0, vue.unref)(runAdAction)
					}, null, 8, [
						"expanded",
						"banner",
						"onAction"
					])) : (0, vue.createCommentVNode)("", true)]),
					default: (0, vue.withCtx)(() => [(0, vue.createVNode)((0, vue.unref)(_hutolu_core.PanelOutlet))]),
					_: 1
				}, 8, [
					"title",
					"version",
					"theme",
					"onUpdate:theme",
					"onClose"
				]);
			};
		}
	});
	var ENTRY = "data-htl-entry";
	var PAGE_MARK = "data-htl-page-entry";
	var TARGET_ATTR = "data-htl-target";
	var PAGE_ATTR = "data-htl-page";
	var TIP_ATTR = "data-htl-tip";
	var TIP_STYLE_ID = "htl-entry-tip-styles";
	var TIP_CSS = "[data-htl-entry]{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin-left:4px;padding:0;border:0;border-radius:5px;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;vertical-align:-5px;cursor:pointer}[data-htl-entry]:hover,[data-htl-entry]:focus-visible{background:color-mix(in srgb,currentColor 16%,transparent)}[data-htl-tip]{position:relative}[data-htl-tip]::after{content:attr(data-htl-tip);position:absolute;left:50%;bottom:calc(100% + 6px);transform:translate(-50%,2px);padding:5px 8px;border-radius:5px;background:color-mix(in srgb,currentColor 10%,transparent);color:inherit;border:1px solid color-mix(in srgb,currentColor 18%,transparent);backdrop-filter:blur(6px);font:500 11px/1.4 system-ui,-apple-system,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .12s,transform .12s;z-index:2147483000}[data-htl-tip]:hover::after,[data-htl-tip]:focus-visible::after{opacity:1;transform:translate(-50%,0)}";
	var DOWNLOAD_SVG = "<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" fill=\"currentColor\"><path d=\"" + mdiDownload + "\"/></svg>";
	function setTarget(el, href, page = false) {
		el.setAttribute(TARGET_ATTR, href);
		if (page) el.setAttribute(PAGE_ATTR, "");
	}
	function markPageEntry(entry) {
		const nodes = [entry, ...entry.querySelectorAll("a, button")];
		for (const node of nodes) setTarget(node, location.href, true);
	}
	function assetButton(href) {
		const el = document.createElement("button");
		el.type = "button";
		el.setAttribute(ENTRY, "");
		el.setAttribute("data-htl-for", href);
		setTarget(el, href);
		el.setAttribute(TIP_ATTR, "加速下载");
		el.setAttribute("aria-label", "加速下载");
		el.innerHTML = DOWNLOAD_SVG;
		return el;
	}
	function ensureTipStyles() {
		if (document.getElementById(TIP_STYLE_ID)) return;
		const style = document.createElement("style");
		style.id = TIP_STYLE_ID;
		style.textContent = TIP_CSS;
		document.head.append(style);
	}
	function open(href) {
		const seg = new URL(href, location.href).pathname.split("/").filter(Boolean);
		if (seg.length < 2) return;
		const type = seg[2] || "";
		const repoRoot = "https://github.com/" + seg[0] + "/" + seg[1];
		if (!type) openTarget(repoRoot);
		else if (type === "releases" && seg[3] !== "download") openTarget(repoRoot);
		else if ([
			"issues",
			"pulls",
			"actions",
			"discussions",
			"wiki",
			"settings"
		].includes(type)) openTarget(repoRoot);
		else openTarget(href);
		(0, _hutolu_core.openPanel)();
	}
	function pageKind() {
		const seg = new URL(location.href).pathname.split("/").filter(Boolean);
		if (seg.length === 2) return "repo";
		if (seg[2] === "tree") return seg.length <= 4 ? "repo" : "dir";
		if (seg[2] === "blob") return "file";
		return "";
	}
	function isVisible(el) {
		if (!el || !el.isConnected) return false;
		if (el.getAttribute("aria-hidden") === "true") return false;
		const style = getComputedStyle(el);
		if (style.display === "none" || style.visibility === "hidden") return false;
		const rect = el.getBoundingClientRect();
		return rect.width > 0 && rect.height > 0;
	}
	function sanitizeClone(root, keepTrailing) {
		root.querySelectorAll("[" + ENTRY + "]").forEach((node) => node.remove());
		[root, ...root.querySelectorAll("*")].forEach((node) => {
			node.removeAttribute("id");
			node.removeAttribute("aria-labelledby");
			node.removeAttribute("aria-describedby");
			node.removeAttribute("aria-controls");
			node.removeAttribute("aria-expanded");
			node.removeAttribute("data-testid");
			node.removeAttribute("data-target");
			node.removeAttribute("data-turbo-frame");
			node.removeAttribute("popover");
			node.removeAttribute("title");
		});
		root.querySelectorAll("[data-testid=\"keybinding-hint\"]").forEach((node) => node.remove());
		if (!keepTrailing) root.querySelectorAll("[data-component=\"ActionList.TrailingVisual\"]").forEach((node) => node.remove());
	}
	function setMenuLabel(clone, label) {
		const labelEl = clone.querySelector("[data-component=\"ActionList.Item.Label\"]");
		if (labelEl) labelEl.textContent = label;
	}
	function addMenuIcon(clone, side) {
		const content = clone.querySelector("[class*=\"ActionListContent\"]");
		const sub = content?.querySelector("[data-component=\"ActionList.Item--DividerContainer\"]");
		const selector = side === "trailing" ? "[data-component=\"ActionList.TrailingVisual\"]" : "[data-component=\"ActionList.LeadingVisual\"]";
		let visual = clone.querySelector(selector);
		if (!visual) {
			visual = document.createElement("span");
			visual.className = side === "trailing" ? "prc-ActionList-TrailingVisual-jwT9C prc-ActionList-VisualWrap-bdCsS" : "prc-ActionList-LeadingVisual-NBr28 prc-ActionList-VisualWrap-bdCsS";
			visual.setAttribute("data-component", side === "trailing" ? "ActionList.TrailingVisual" : "ActionList.LeadingVisual");
			if (side === "trailing") (sub || content || clone).append(visual);
			else if (content && sub) content.insertBefore(visual, sub);
			else (content || clone).prepend(visual);
		}
		visual.innerHTML = DOWNLOAD_SVG;
	}
	function actionOf(clone) {
		return clone.querySelector("a, button") || clone;
	}
	function makeMenuTrigger(source, label, marker, target, side) {
		const clone = source.cloneNode(true);
		sanitizeClone(clone, side === "trailing");
		clone.setAttribute(PAGE_MARK, marker);
		setMenuLabel(clone, label);
		addMenuIcon(clone, side);
		clone.setAttribute("role", "menuitem");
		clone.setAttribute("tabindex", "0");
		const action = actionOf(clone);
		if (action instanceof HTMLAnchorElement) action.setAttribute("href", "#");
		action.setAttribute("aria-label", label);
		setTarget(action, target, true);
		return clone;
	}
	function findOpenMenu(match) {
		return [...document.querySelectorAll("[data-component=\"ActionList\"], [role=\"menu\"]")].find((menu) => isVisible(menu) && match(menu)) || null;
	}
	function findActionItem(menu, match) {
		const items = [...menu.querySelectorAll("li[data-component=\"ActionList.Item\"], [role=\"menuitem\"], li")];
		for (const item of items) {
			if (item.closest("[" + PAGE_MARK + "]")) continue;
			if (match((item.querySelector("[data-component=\"ActionList.Item.Label\"]")?.textContent || item.textContent || "").trim().replace(/\s+/g, " "))) return item.closest("li[data-component=\"ActionList.Item\"]") || item.closest("[role=\"menuitem\"]") || item;
		}
		return null;
	}
	function upsertEntry(marker, factory, parent, mode, anchor, sync) {
		if (!parent) return null;
		const nodes = [...document.querySelectorAll("[" + PAGE_MARK + "=\"" + marker + "\"]")];
		const entry = nodes.shift() || factory();
		nodes.forEach((node) => node.remove());
		if (mode === "prepend") {
			if (parent.firstElementChild !== entry) parent.prepend(entry);
		} else if (anchor) {
			if (anchor.nextElementSibling !== entry) anchor.after(entry);
		} else if (!entry.isConnected) parent.append(entry);
		sync?.(entry);
		return entry;
	}
	function decorateCodeMenu() {
		const menu = findOpenMenu((el) => /Download ZIP/i.test(el.textContent || ""));
		if (!menu) return;
		const source = findActionItem(menu, (label) => /^Download ZIP$/i.test(label));
		if (!source) return;
		upsertEntry("code", () => makeMenuTrigger(source, "加速下载", "code", location.href, "leading"), source.parentElement, "after", source, markPageEntry);
	}
	function decorateMoreMenu() {
		const menu = findOpenMenu((el) => /Go to file/.test(el.textContent || "") && /Branches/.test(el.textContent || "") && /Tags/.test(el.textContent || ""));
		if (!menu) return;
		const source = findActionItem(menu, (label) => /^Go to file$/i.test(label)) || findActionItem(menu, (label) => /^Branches$/i.test(label));
		if (!source) return;
		upsertEntry("more", () => makeMenuTrigger(source, "加速下载", "more", location.href, "leading"), source.parentElement, "after", source, markPageEntry);
	}
	function decoratePathNav() {
		const breadcrumbs = document.querySelector("[data-testid=\"breadcrumbs\"]");
		if (!breadcrumbs) return;
		const container = breadcrumbs.parentElement;
		if (!container) return;
		const filename = container.querySelector("[data-testid=\"breadcrumbs-filename\"]");
		const copy = [...container.querySelectorAll("button[data-component=\"IconButton\"]")].find((b) => b.querySelector(".octicon-copy"));
		upsertEntry("path-nav", () => makePathNavButton(copy ?? null), container, "after", copy || filename || null, markPageEntry);
	}
	function makePathNavButton(copy) {
		if (copy) {
			const clone = copy.cloneNode(true);
			sanitizeClone(clone, true);
			clone.setAttribute(PAGE_MARK, "path-nav");
			clone.setAttribute("aria-label", "加速下载");
			clone.setAttribute(TIP_ATTR, "加速下载");
			clone.innerHTML = DOWNLOAD_SVG;
			setTarget(clone, location.href, true);
			return clone;
		}
		const el = document.createElement("button");
		el.type = "button";
		el.setAttribute(PAGE_MARK, "path-nav");
		el.setAttribute(ENTRY, "");
		el.style.cssText = "display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;margin-left:4px;padding:0;border:0;border-radius:6px;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;cursor:pointer";
		el.setAttribute("aria-label", "加速下载");
		el.setAttribute(TIP_ATTR, "加速下载");
		el.innerHTML = DOWNLOAD_SVG;
		setTarget(el, location.href, true);
		return el;
	}
	function prunePageEntries(kind) {
		const allowed = kind === "repo" ? ["code", "more"] : kind === "dir" || kind === "file" ? ["path-nav"] : [];
		document.querySelectorAll("[" + PAGE_MARK + "]").forEach((node) => {
			const marker = node.getAttribute(PAGE_MARK);
			if (!marker || !allowed.includes(marker)) node.remove();
		});
	}
	function scanAssets() {
		document.querySelectorAll("[" + ENTRY + "]").forEach((node) => {
			if (node.closest("[role=\"menu\"], [data-component=\"ActionList\"], .htl-menu")) node.remove();
		});
		document.querySelectorAll("a[href*=\"/releases/download/\"], a[href*=\"/archive/refs/\"]").forEach((link) => {
			const href = link.getAttribute("href");
			if (!href || link.closest("[" + PAGE_MARK + "]")) return;
			if (link.closest("[role=\"menu\"], [data-component=\"ActionList\"], .htl-menu")) return;
			const existing = link.nextElementSibling;
			if (existing?.hasAttribute(ENTRY)) {
				if (existing.getAttribute("data-htl-for") !== href) {
					existing.setAttribute("data-htl-for", href);
					setTarget(existing, href);
				}
				return;
			}
			link.insertAdjacentElement("afterend", assetButton(href));
		});
	}
	function scanPage() {
		const kind = pageKind();
		prunePageEntries(kind);
		if (kind === "repo") {
			decorateCodeMenu();
			decorateMoreMenu();
		}
		if (kind === "dir" || kind === "file") decoratePathNav();
	}
	function scan() {
		ensureTipStyles();
		scanAssets();
		scanPage();
	}
	var timer = 0;
	var maxTimer = 0;
	function scheduleScan() {
		window.clearTimeout(timer);
		timer = window.setTimeout(scan, 120);
		if (!maxTimer) maxTimer = window.setTimeout(() => {
			maxTimer = 0;
			scan();
		}, 400);
	}
	function installTriggers() {
		ensureTipStyles();
		const observer = new MutationObserver(scheduleScan);
		observer.observe(document.documentElement, {
			childList: true,
			subtree: true
		});
		const onEntryClick = (event) => {
			if (event.defaultPrevented || event.button !== 0) return;
			const entry = event.target instanceof Element ? event.target.closest("[data-htl-target]") : null;
			if (!entry) return;
			const href = entry.hasAttribute(PAGE_ATTR) ? location.href : entry.getAttribute(TARGET_ATTR);
			if (!href) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			open(href);
		};
		document.addEventListener("click", onEntryClick, true);
		const onMenuTrigger = (event) => {
			const target = event.target instanceof Element ? event.target : null;
			if (!target || !target.closest("button[aria-haspopup], summary[aria-haspopup], [data-testid=\"tree-overflow-menu-anchor\"]")) return;
			for (let i = 1; i <= 4; i++) window.setTimeout(scan, i * 60);
		};
		document.addEventListener("pointerdown", onMenuTrigger, true);
		const routeChanged = () => {
			refreshFromLocation();
			scheduleScan();
		};
		const originalPush = history.pushState;
		const originalReplace = history.replaceState;
		history.pushState = function(...args) {
			const result = originalPush.apply(this, args);
			routeChanged();
			return result;
		};
		history.replaceState = function(...args) {
			const result = originalReplace.apply(this, args);
			routeChanged();
			return result;
		};
		const events = [
			"popstate",
			"hashchange",
			"turbo:load",
			"turbo:render",
			"turbo:frame-render",
			"turbo:morph",
			"pageshow",
			"htl:location"
		];
		const handler = () => routeChanged();
		events.forEach((name) => window.addEventListener(name, handler));
		scheduleScan();
		return () => {
			observer.disconnect();
			document.removeEventListener("click", onEntryClick, true);
			document.removeEventListener("pointerdown", onMenuTrigger, true);
			events.forEach((name) => window.removeEventListener(name, handler));
			history.pushState = originalPush;
			history.replaceState = originalReplace;
			window.clearTimeout(timer);
			window.clearTimeout(maxTimer);
		};
	}
	(0, _hutolu_core.mountPanel)({
		hostTag: "htl-github-download-ext",
		component: App_default,
		pages: panelPageList,
		defaultPage: "accel",
		onMenu: () => {
			refreshFromLocation();
			(0, _hutolu_core.openPanel)();
		},
		onReady: () => installTriggers()
	});
})(window.HTLCommon, window.HTLVue, window.HTLVuetifyComponents);

