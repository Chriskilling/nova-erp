<script setup lang="ts">
import { ref } from 'vue'
import { User, Lock, Right } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { L, T } from '../locales'
import {sandbox,version} from '../publicConfig'
import Appearance from '../components/Appearance.vue'
import { auth, credentials, abilities, position } from '../auth'
const s = useApp(),
  account = ref(''),
  pass = ref(''),
  error = ref<ReturnType<typeof auth.match>>(),
  choosing = ref(false)
function enter() {
  error.value = auth.match(account.value, pass.value)
  if (!error.value) return s.login(credentials.name)
  document
    .querySelectorAll<HTMLInputElement>('.signin input')
    [error.value === 'account' ? 0 : 1]?.focus()
}
</script>
<template>
  <div class="login">
    <section class="hero">
      <div class="brand"><img src="/nova.svg" alt="" />Nova ERP</div>
      <div class="intro">
        <h1>{{L('一套系统，','Purchasing, sales')}}<br/>{{L('管理采购、销售与库存','and stock in sync')}}</h1>
        <p>
          {{
            L(
              '从采购审批到仓库发货，清晰掌握每一笔业务的进展。',
              'Follow every order from purchase approval to warehouse dispatch.',
            )
          }}
        </p>
      </div>
      <svg viewBox="0 0 620 410" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x2="1" y2="1">
            <stop stop-color="#fff" />
            <stop offset="1" stop-color="#89ddff" />
          </linearGradient>
          <linearGradient id="side" x2="0" y2="1">
            <stop stop-color="#88afff" />
            <stop offset="1" stop-color="#3965ee" />
          </linearGradient>
          <g id="box">
            <path d="M0 0 85 -45 170 0 85 46Z" fill="url(#sky)" />
            <path d="M0 0 85 46V138L0 92Z" fill="#adcfff" />
            <path d="M85 46 170 0V92L85 138Z" fill="url(#side)" />
            <path d="M32 17 118 -28 137 -18 52 28V57L32 46Z" fill="#fff" opacity=".7" />
            <path d="M103 101l40 -22m-40 30 22 -12" stroke="white" stroke-width="4" />
          </g>
        </defs>
        <g fill="none" stroke="#fff" opacity=".28">
          <path
            v-for="i in 10"
            :key="i"
            :d="'M-80 ' + (i * 46 - 110) + 'l730 390M-40 ' + (i * 46 + 220) + 'l720 -385'"
          />
        </g>
        <path
          d="M46 190 297 58 563 198 311 335Z"
          fill="#163acd"
          opacity=".4"
          stroke="#86ccff"
          stroke-width="3"
        />
        <use href="#box" x="211" y="71" />
        <use href="#box" x="305" y="122" />
        <use href="#box" x="116" y="122" />
        <use href="#box" x="211" y="174" />
        <use href="#box" x="211" y="61" />
        <g transform="translate(414 19)">
          <rect width="141" height="85" rx="14" fill="#fff" />
          <path
            d="M16 64 41 43 64 52 91 24 107 36 126 16"
            stroke="#3061ee"
            fill="none"
            stroke-width="5"
          />
        </g>
      </svg>
      <footer>Nova ERP · v{{version}}</footer>
    </section>
    <section class="signin">
      <div class="tools"><a href="#/showcase">{{L('产品介绍','Overview')}}</a><Appearance /></div>
      <form @submit.prevent="enter()">
        <div class="brand"><img src="/nova.svg" alt="" />Nova ERP</div>
        <h1>{{ L('欢迎回来', 'Welcome back') }}</h1>
        <p>{{ L('登录你的 Nova ERP 工作台', 'Sign in to your Nova ERP workspace') }}</p>
        <label
          >{{ L('用户名', 'Username')
          }}<el-input
            v-model="account"
            :aria-invalid="error === 'account'"
            @input="error = undefined"
            :prefix-icon="User"
            :placeholder="credentials.name"
            autofocus
            autocomplete="off"
        /></label>
        <label
          >{{ L('密码', 'Password')
          }}<el-input
            v-model="pass"
            :aria-invalid="error === 'password'"
            @input="error = undefined"
            type="password"
            show-password
            :prefix-icon="Lock"
            :placeholder="credentials.password"
            autocomplete="off"
        /></label>
        <p v-if="error" class="danger" role="alert">
          {{ L('用户名或密码错误，请重新输入', 'Incorrect username or password. Try again.') }}
        </p>
        <el-button :type="sandbox?'default':'primary'" :loading="s.busy" native-type="submit">{{ L('登录','Sign in') }}<el-icon><Right/></el-icon></el-button>
        <template v-if="sandbox">
        <el-divider>{{ L('或','OR') }}</el-divider>
        <el-button class="direct" type="primary" :loading="s.busy" @click="s.login(credentials.name)">{{ L('立即体验系统','Try Nova ERP') }}</el-button>
        <el-button plain :disabled="s.busy" @click="choosing=true">{{ L('选择体验角色','Choose a role') }}</el-button>
        </template>
        <div class="notice"><div v-if="sandbox">{{ credentials.name }}　/　{{ credentials.password }}</div>
          {{
            L(
              '当前为产品体验环境，数据仅保存在当前浏览器。请勿使用真实密码或录入敏感业务资料。',
              'This is a local product sandbox. Data stays in this browser. Do not enter real credentials or sensitive information.',
            )
          }}
        </div>
      </form>
      <el-dialog v-if="sandbox"
        v-model="choosing"
        width="min(850px,94vw)"
        :title="L('选择体验身份', 'Explore by role')"
        class="identity"
        destroy-on-close
      >
        <div class="identities">
          <article v-for="u in auth.choices(s.db)" :key="u.id">
            <b :class="'avatar a' + u.avatar">{{ u.name[0] }}</b>
            <strong
              >{{ u.name }} ·
              {{
                u.roleId === 'admin'
                  ? L('系统管理员', 'Administrator')
                  : u.roleId === 'chief'
                    ? L('审批主管', 'Approver')
                    : T(u.roleId) === u.roleId
                      ? s.db.roles.find((r) => r.id === u.roleId)?.name
                      : T(u.roleId)
              }}</strong
            >
            <small>{{ position(s.db, u) }}</small><span>{{ abilities(s.db, u) }}</span>
            <el-button type="primary" plain :disabled="s.busy" @click="s.login(u.id)"
              >{{ L('进入系统', 'Enter workspace') }} →</el-button
            >
          </article>
        </div>
      </el-dialog>
    </section>
  </div>
</template>
