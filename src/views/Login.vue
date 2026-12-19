<script setup lang="ts">
import { ref } from 'vue'
import { User, Lock, Right } from '@element-plus/icons-vue'
import { useApp } from '../store'
import { L } from '../locales'
import Appearance from '../components/Appearance.vue'
const s = useApp(),
  account = ref(''),
  pass = ref(''),
  error = ref(false)
function enter(quick = false) {
  if (quick || (account.value.trim() === 'admin' && pass.value === 'nova2026')) s.login('admin')
  else {
    error.value = true
    document
      .querySelectorAll<HTMLInputElement>('.signin input')
      [account.value.trim() === 'admin' ? 1 : 0]?.focus()
  }
}
</script>
<template>
  <div class="login">
    <section class="hero">
      <div class="brand"><img src="/nova.svg" alt="" />Nova ERP</div>
      <div class="intro">
        <small>INVENTORY &nbsp; / &nbsp; SALES &nbsp; / &nbsp; INSIGHTS</small>
        <h1>{{ L('让每一笔生意，', 'Every order,') }}<br />{{ L('清晰可见。', 'in focus.') }}</h1>
        <p>
          {{
            L(
              '连接商品、库存与订单，掌握经营全貌。',
              'Connect products, inventory and orders in one workspace.',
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
      <footer>© 2026 Nova ERP</footer>
    </section>
    <section class="signin">
      <div class="tools"><Appearance /></div>
      <form @submit.prevent="enter()">
        <div class="brand"><img src="/nova.svg" alt="" />Nova ERP</div>
        <h1>{{ L('欢迎回来', 'Welcome back') }}</h1>
        <p>{{ L('登录你的 Nova ERP 工作台', 'Sign in to your Nova ERP workspace') }}</p>
        <label
          >{{ L('演示账号', 'Demo account')
          }}<el-input
            v-model="account"
            :aria-invalid="error && account.trim() !== 'admin'"
            @input="error = false"
            :prefix-icon="User"
            placeholder="admin"
            autocomplete="off"
        /></label>
        <label
          >{{ L('演示密码', 'Demo password')
          }}<el-input
            v-model="pass"
            :aria-invalid="error && pass !== 'nova2026'"
            @input="error = false"
            type="password"
            show-password
            :prefix-icon="Lock"
            placeholder="nova2026"
            autocomplete="off"
        /></label>
        <p v-if="error" class="danger">
          {{ L('请填写正确的演示账号和密码', 'Enter the demo account and password') }}
        </p>
        <el-button type="primary" native-type="submit"
          >{{ L('登录', 'Sign in') }}<el-icon><Right /></el-icon
        ></el-button>
        <el-divider>{{ L('或', 'OR') }}</el-divider>
        <el-button plain type="primary" @click="enter(true)">{{
          L('一键体验演示账号', 'Explore demo')
        }}</el-button>
        <div class="notice">
          admin &nbsp; / &nbsp; nova2026<br />{{
            L('仅供演示，请勿输入真实凭证。', 'Demo only. Never enter real credentials.')
          }}
        </div>
      </form>
    </section>
  </div>
</template>
