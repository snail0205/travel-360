<template>
  <div v-if="tour" class="tour-detail" :class="{ 'is-header-hidden': headerHidden }">
    <div class="container">
      <!-- 麵包屑 -->
      <UBreadcrumb :items="items" class="crumbs" />

      <!-- A7：來源過期時不輸出價格與成團狀態，改以中性文案提示 -->
      <div v-if="stale" class="stale-notice" role="status">
        <UIcon name="i-lucide-info" class="stale-notice__icon" />
        <span>本團價格及成團狀態暫未能確認，請向門店查詢，價格以確認時為準。</span>
      </div>

      <!-- ===== 產品摘要（左圖 + 右側卡片） ===== -->
      <section class="summary">
        <div class="summary__grid">
          <!-- 圖片畫廊 -->
          <div class="gallery">
            <div class="gallery__main">
              <NuxtImg
                :src="tour.gallery[currentImage]"
                :alt="tour.title"
                width="800"
                height="600"
                sizes="xs:100vw lg:640px"
                loading="eager"
                fetchpriority="high"
                :preload="{ fetchPriority: 'high' }"
              />
              <button
                v-if="tour.gallery.length > 1"
                type="button"
                class="gallery__nav gallery__nav--prev"
                aria-label="上一張"
                @click="stepImage(-1)"
              >
                <UIcon name="i-lucide-chevron-left" />
              </button>
              <button
                v-if="tour.gallery.length > 1"
                type="button"
                class="gallery__nav gallery__nav--next"
                aria-label="下一張"
                @click="stepImage(1)"
              >
                <UIcon name="i-lucide-chevron-right" />
              </button>
              <span class="gallery__counter">{{ currentImage + 1 }} / {{ tour.gallery.length }}</span>
            </div>
            <div class="gallery__thumbs">
              <button
                v-for="(img, idx) in tour.gallery"
                :key="idx"
                type="button"
                class="thumb"
                :class="{ active: idx === currentImage }"
                :aria-label="`查看第 ${idx + 1} 張圖片`"
                @click="currentImage = idx"
              >
                <NuxtImg :src="img" alt="" width="120" height="90" sizes="120px" loading="lazy" />
              </button>
            </div>
          </div>

          <!-- 右側卡片：標題 + 資訊行 + 行程特色 + 集合地點 + 預訂 -->
          <aside class="summary__card">
            <h1 class="summary__title">
              <span class="summary__title-desktop">{{ displayTitle }}</span>
              <span class="summary__title-mobile">{{ tour.title }}</span>
            </h1>

            <div class="summary__bar">
              <div class="summary__bar-info">
                <span class="summary__code">團號：{{ tour.code }}</span>
                <span class="summary__badge summary__badge--score">
                  <UIcon name="i-lucide-star" /> {{ tour.rating.toFixed(1) }}
                </span>
                <span class="summary__sold-inline">已售 {{ tour.sold }}+ 人</span>
              </div>
              <div class="summary__bar-actions">
                <button type="button" class="icon-btn" aria-label="分享" @click="shareTour">
                  <UIcon name="i-lucide-share-2" />
                </button>
                <button
                  type="button"
                  class="icon-btn"
                  :class="{ 'is-active': favorited }"
                  :aria-label="favorited ? '取消收藏' : '收藏'"
                  @click="favorited = !favorited"
                >
                  <UIcon name="i-lucide-heart" />
                </button>
                <a
                  :href="whatsappLink"
                  target="_blank"
                  rel="noopener"
                  class="icon-btn icon-btn--wa"
                  data-track-placement="tour-summary"
                  :data-tour-code="tour?.code"
                  :data-tour-title="tour?.title"
                  :data-value="totalPrice"
                  aria-label="WhatsApp 查詢"
                >
                  <NuxtImg src="/images/whatsapp.webp" alt="WhatsApp" width="40" height="40" sizes="24px" loading="lazy" />
                </a>
              </div>
            </div>

            <!-- 移動端：標籤與評價入口 -->
            <div v-if="tour.tags.length" class="summary__tags">
              <span v-for="tag in tour.tags" :key="tag" class="summary__tag">{{ tag }}</span>
            </div>
            <button type="button" class="summary__review-link" @click="scrollToSection('reviews')">
              <span class="summary__review-score">{{ tour.reviews.score.toFixed(1) }}<small>分</small></span>
              <span class="summary__review-good">很好</span>
              <span class="summary__review-count">{{ tour.reviews.total }}則評價</span>
              <UIcon name="i-lucide-chevron-right" />
            </button>

            <div class="summary__meeting">
              <span class="summary__meeting-label">集合地點</span>
              <p class="summary__meeting-text">{{ tour.meetingPoint }}</p>
            </div>

            <div class="booking__price">
              <div class="booking__price-main">
                <template v-if="selectedDatePrice != null">
                  <span class="booking__currency">HK$</span>
                  <span class="booking__amount">{{ selectedDatePrice.toLocaleString() }}</span>
                  <span class="booking__unit">/人起</span>
                </template>
                <span v-else class="booking__amount booking__amount--ask">請向門店查詢</span>
              </div>
              <div v-if="tour.originalPrice && tour.price != null" class="booking__discount">
                <span class="booking__original">HK${{ tour.originalPrice.toLocaleString() }}</span>
                <span class="booking__save">已減 HK${{ (tour.originalPrice - tour.price).toLocaleString() }}</span>
              </div>
              <p class="booking__sold">已售 {{ tour.sold }}+ 人</p>
              <p v-if="priceDisclaimer" class="booking__disclaimer">{{ priceDisclaimer }}</p>
            </div>

            <!-- 日期／人數：桌機內嵌；移動端改為底部面板 -->
            <div class="booking-drawer" :class="{ 'is-open': bookingOpen }">
              <button
                type="button"
                class="booking-drawer__backdrop"
                aria-label="關閉日期及人數選擇"
                tabindex="-1"
                @click="closeBooking"
              />
              <div
                class="booking-drawer__panel"
                :role="bookingOpen ? 'dialog' : undefined"
                :aria-modal="bookingOpen ? 'true' : undefined"
                aria-labelledby="booking-drawer-title"
              >
                <div class="booking-drawer__head">
                  <span class="booking-drawer__grabber" aria-hidden="true" />
                  <h2 id="booking-drawer-title" class="booking-drawer__title">請選擇出發日期／人數</h2>
                  <button type="button" class="booking-drawer__close" aria-label="關閉" @click="closeBooking">
                    <UIcon name="i-lucide-x" />
                  </button>
                </div>
                <div class="booking-drawer__scroll">

            <div class="calendar">
              <div class="calendar__head">
                <button type="button" class="calendar__nav" aria-label="上一個月" @click="stepMonth(-1)">
                  <UIcon name="i-lucide-chevron-left" />
                </button>
                <div class="calendar__tabs">
                  <button
                    v-for="m in months"
                    :key="m.key"
                    type="button"
                    class="calendar__tab"
                    :class="{ active: activeMonth === m.key }"
                    @click="activeMonth = m.key"
                  >
                    {{ m.label }}
                  </button>
                </div>
                <button type="button" class="calendar__nav" aria-label="下一個月" @click="stepMonth(1)">
                  <UIcon name="i-lucide-chevron-right" />
                </button>
              </div>

              <div class="calendar__week">
                <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
              </div>
              <div class="calendar__days">
                <template v-for="cell in calendarCells" :key="cell.key">
                  <span v-if="!cell.date" class="day-cell is-blank" />
                  <button
                    v-else
                    type="button"
                    class="day-cell"
                    :class="{
                      'is-available': cell.available,
                      'is-selected': cell.date === selectedDate
                    }"
                    :disabled="!cell.available"
                    @click="selectedDate = cell.date ?? ''"
                  >
                    <span class="day-cell__top">
                      <span v-if="cell.deal" class="day-cell__deal">惠</span>
                      <span v-if="cell.status" class="day-cell__dot" :class="`is-${cell.status}`" />
                    </span>
                    <span class="day-cell__num">{{ cell.day }}</span>
                    <span class="day-cell__price">{{ cell.price ?? '' }}</span>
                  </button>
                </template>
              </div>
              <div class="calendar__legend">
                <span><i class="legend-dot is-full" /> 已成團</span>
                <span><i class="legend-dot is-soon" /> 快將成團</span>
              </div>
            </div>

            <div class="booking__panel">
              <div class="booking__row"><span>出發日期</span><strong>{{ selectedDateLabel }}</strong></div>
              <div class="booking__row"><span>出發團號</span><strong>{{ bookingCode }}</strong></div>

              <div class="counter-row">
                <span>成人</span>
                <div class="counter">
                  <button type="button" :disabled="adults <= 1" aria-label="減少成人" @click="adults--">−</button>
                  <span>{{ adults }}</span>
                  <button type="button" :disabled="adults >= 9" aria-label="增加成人" @click="adults++">+</button>
                </div>
              </div>
              <div class="counter-row">
                <span>小童（2–11歲）</span>
                <div class="counter">
                  <button type="button" :disabled="children <= 0" aria-label="減少小童" @click="children--">−</button>
                  <span>{{ children }}</span>
                  <button type="button" :disabled="children >= 9" aria-label="增加小童" @click="children++">+</button>
                </div>
              </div>
              <div class="counter-row">
                <span>房間數</span>
                <div class="counter">
                  <button type="button" :disabled="rooms <= 1" aria-label="減少房間" @click="rooms--">−</button>
                  <span>{{ rooms }}</span>
                  <button type="button" :disabled="rooms >= 5" aria-label="增加房間" @click="rooms++">+</button>
                </div>
              </div>

              <div class="booking__total">
                <span>預估團費</span>
                <strong v-if="totalPrice != null">HK${{ totalPrice.toLocaleString() }}</strong>
                <strong v-else>請向門店查詢</strong>
              </div>

            </div>
                </div>
                <div class="booking-drawer__footer">
                  <div class="booking-drawer__summary">
                    <span>預估團費</span>
                    <strong v-if="totalPrice != null">HK${{ totalPrice.toLocaleString() }}</strong>
                    <strong v-else>請向門店查詢</strong>
                  </div>
                  <a
                    :href="whatsappLink"
                    target="_blank"
                    rel="noopener"
                    class="booking__cta"
                    data-track-placement="tour-booking"
                    :data-tour-code="tour?.code"
                    :data-tour-title="tour?.title"
                    :data-value="totalPrice"
                  >
                  WhatsApp 查詢及報名
                  </a>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <!-- ===== 移動端：快速日期列（桌機隱藏） ===== -->
      <div v-if="quickDates.length" class="m-dates" aria-label="快速選擇出發日期">
        <span class="m-dates__label">選擇日期</span>
        <div class="m-dates__scroll">
          <button
            v-for="d in quickDates"
            :key="d.date"
            type="button"
            class="m-date"
            :class="{ 'is-active': d.date === selectedDate }"
            :aria-pressed="d.date === selectedDate"
            @click="selectQuickDate(d.date)"
          >
            <span class="m-date__day">{{ quickDateLabel(d.date) }}</span>
            <strong class="m-date__price">{{ d.price != null ? `HKD ${d.price.toLocaleString()}+` : '請向門店查詢' }}</strong>
          </button>
        </div>
        <button type="button" class="m-dates__more" @click="openBooking">更多<br>日期</button>
      </div>

      <!-- ===== 移動端：吸頂章節導航（桌機隱藏） ===== -->
      <nav class="m-tabs" aria-label="本頁章節">
        <button
          v-for="tab in mobileTabs"
          :key="tab.id"
          type="button"
          class="m-tab"
          :class="{ 'is-active': activeTab === tab.id }"
          :aria-current="activeTab === tab.id ? 'true' : undefined"
          @click="scrollToSection(tab.id)"
        >
          {{ tab.label }}
        </button>
      </nav>

      <!-- ===== 行程概覽 ===== -->
      <section id="overview" class="overview anchor-section">
        <div class="section-head">
          <h2>
            <span class="heading-desktop">行程概覽</span>
            <span class="heading-mobile">產品特色</span>
          </h2>
          <span class="section-head__line" />
        </div>
        <div class="overview__layout">
          <div class="overview__features">
            <div v-for="feature in tour.overview.features" :key="feature.title" class="feature-card">
              <h3 class="feature-card__title">
                <UIcon :name="feature.icon" class="feature-card__icon" /> {{ feature.title }}
              </h3>
              <ul class="feature-card__list">
                <li v-for="point in feature.points" :key="point">{{ point }}</li>
              </ul>
            </div>
          </div>
          <NuxtImg
            class="overview__image"
            :src="tour.overview.image"
            :alt="tour.title"
            width="640"
            height="480"
            sizes="xs:100vw lg:480px"
            loading="lazy"
          />
        </div>
      </section>

      <!-- ===== 每日行程 ===== -->
      <section id="itinerary" class="itinerary anchor-section">
        <div class="section-head">
          <h2>
            <span class="heading-desktop">每日行程</span>
            <span class="heading-mobile">{{ tour.itinerary.length }}天行程</span>
          </h2>
          <span class="section-head__line" />
          <button v-if="!hasSegments" type="button" class="section-head__action" @click="toggleAll">
            {{ allExpanded ? '收起全部行程' : '展開全部行程' }}
            <UIcon :name="allExpanded ? 'i-lucide-minus' : 'i-lucide-plus'" />
          </button>
        </div>

        <!-- 移動端：輕量客服提問入口（桌機隱藏） -->
        <a
          :href="whatsappLink"
          target="_blank"
          rel="noopener"
          class="m-ask"
          data-track-placement="tour-m-ask"
          :data-tour-code="tour?.code"
          :data-tour-title="tour?.title"
          :data-value="totalPrice"
        >
          <span class="m-ask__icon"><UIcon name="i-lucide-message-circle-question-mark" /></span>
          <span class="m-ask__text">對日期、房型或行程有疑問？</span>
          <span class="m-ask__cta">聯絡客服 <UIcon name="i-lucide-chevron-right" /></span>
        </a>

        <!-- 分段式：左側 Day 導覽 + 右側分段詳情 -->
        <div v-if="hasSegments" class="day-detail">
          <nav class="day-nav" aria-label="行程日數">
            <button
              v-for="day in tour.itinerary"
              :key="day.day"
              type="button"
              class="day-nav__item"
              :class="{ active: activeDay === day.day }"
              @click="goToDay(day.day)"
            >
              Day {{ day.day }}
            </button>
          </nav>

          <div class="day-detail__body">
            <div
              v-for="day in tour.itinerary"
              :key="day.day"
              :ref="(el) => setDayPanel(day.day, el)"
              class="day-panel"
            >
              <div class="day-route">
                <span class="day-route__badge">Day {{ day.day }}</span>
                <p class="day-route__text">{{ day.route.join('—') }}</p>
              </div>

              <div v-for="(seg, si) in (day.segments ?? [])" :key="si" class="seg">
                <div class="seg__head">
                  <UIcon :name="segmentIcon(seg.kind)" class="seg__icon" />
                  <span class="seg__period">{{ seg.period }}</span>
                </div>

                <div class="seg__body">
                  <p v-if="seg.duration" class="seg__duration">
                    <UIcon name="i-lucide-clock" /> {{ seg.duration }}
                  </p>

                  <p v-if="seg.text" class="seg__text">{{ seg.text }}</p>

                  <p v-if="seg.name" class="seg__name">
                    <span class="seg__name-text">{{ seg.name }}</span>
                    <span v-if="seg.ticket" class="seg__ticket">（{{ seg.ticket }}）</span>
                    <span v-if="seg.score" class="seg__score">{{ seg.score }}分</span>
                    <span v-if="seg.type" class="seg__type">{{ seg.type }}</span>
                    <span v-if="seg.type" class="seg__hearts">♥♥♥♥♥</span>
                  </p>

                  <div
                    v-if="seg.images?.length"
                    class="seg__images"
                    :class="{ 'seg__images--single': seg.images.length === 1 }"
                  >
                    <figure v-for="(img, ii) in seg.images" :key="ii" class="seg__figure">
                      <NuxtImg :src="img" :alt="seg.name ?? ''" width="480" height="360" sizes="xs:100vw sm:50vw lg:480px" loading="lazy"></NuxtImg>
                      <figcaption v-if="seg.name">{{ seg.name }}</figcaption>
                    </figure>
                  </div>

                  <p v-if="seg.desc" class="seg__desc">{{ seg.desc }}</p>
                </div>
              </div>

              <p v-if="day.note" class="day-card__note">{{ day.note }}</p>
            </div>
          </div>
        </div>

        <!-- 手風琴式：其它產品沿用 -->
        <ol v-else class="timeline">
          <li v-for="day in tour.itinerary" :key="day.day" class="timeline__item">
            <div class="timeline__marker">
              <span class="timeline__num">第{{ day.day }}天</span>
              <span class="timeline__dot" />
            </div>

            <div class="day-card">
              <button type="button" class="day-card__head" @click="toggleDay(day.day)">
                <NuxtImg :src="day.image" :alt="day.title" class="day-card__thumb" width="200" height="150" sizes="200px" loading="lazy" />
                <div class="day-card__intro">
                  <span class="day-card__no">第{{ day.day }}天</span>
                  <h3 class="day-card__title">{{ day.title }}</h3>
                  <p class="day-card__route">
                    <UIcon name="i-lucide-map-pin" class="day-card__pin" />
                    {{ day.route.join(' ····· ') }}
                  </p>
                </div>
                <UIcon
                  :name="isExpanded(day.day) ? 'i-lucide-minus' : 'i-lucide-plus'"
                  class="day-card__toggle"
                />
              </button>

              <div v-show="isExpanded(day.day)" class="day-card__body">
                <p class="day-card__route-en">{{ day.routeEn.join(' ····· ') }}</p>
                <p class="day-card__content">{{ day.content }}</p>

                <div class="day-card__facts">
                  <div class="fact">
                    <h4 class="fact__title"><UIcon name="i-lucide-utensils" /> 餐食</h4>
                    <p>早餐：{{ day.meals.breakfast }}</p>
                    <p>午餐：{{ day.meals.lunch }}</p>
                    <p v-if="day.meals.afternoonTea">下午茶：{{ day.meals.afternoonTea }}</p>
                    <p>晚餐：{{ day.meals.dinner }}</p>
                  </div>
                  <div class="fact">
                    <h4 class="fact__title"><UIcon name="i-lucide-bed-double" /> 住宿</h4>
                    <p>{{ day.hotel }}</p>
                  </div>
                </div>

                <p v-if="day.note" class="day-card__note">{{ day.note }}</p>
              </div>
            </div>
          </li>
        </ol>
      </section>

      <!-- ===== 費用說明 ===== -->
      <section id="inclusions" class="inclusion anchor-section">
        <div class="section-head">
          <h2>費用說明</h2>
          <span class="section-head__line" />
        </div>
        <div class="inclusion__grid">
          <div class="inclusion__col" :class="{ 'is-open': includedOpen }">
            <h3 class="inclusion__title is-included">
              <button
                type="button"
                class="inclusion__toggle"
                :aria-expanded="includedOpen"
                aria-controls="inclusion-included"
                @click="includedOpen = !includedOpen"
              >
                <UIcon name="i-lucide-circle-check" />
                <span>費用包含</span>
                <span class="inclusion__count">{{ tour.inclusions.length }} 項</span>
                <UIcon class="inclusion__chevron" name="i-lucide-chevron-down" />
              </button>
            </h3>
            <ul id="inclusion-included" class="inclusion__list">
              <li v-for="item in tour.inclusions" :key="item">{{ item }}</li>
            </ul>
          </div>
          <div class="inclusion__col" :class="{ 'is-open': excludedOpen }">
            <h3 class="inclusion__title is-excluded">
              <button
                type="button"
                class="inclusion__toggle"
                :aria-expanded="excludedOpen"
                aria-controls="inclusion-excluded"
                @click="excludedOpen = !excludedOpen"
              >
                <UIcon name="i-lucide-circle-x" />
                <span>費用不包含</span>
                <span class="inclusion__count">{{ tour.exclusions.length }} 項</span>
                <UIcon class="inclusion__chevron" name="i-lucide-chevron-down" />
              </button>
            </h3>
            <ul id="inclusion-excluded" class="inclusion__list">
              <li v-for="item in tour.exclusions" :key="item">{{ item }}</li>
            </ul>
          </div>
        </div>
      </section>

      <!-- ===== 預訂須知 ===== -->
      <section id="notes" class="notes anchor-section">
        <div class="section-head">
          <h2>預訂須知</h2>
          <span class="section-head__line" />
        </div>
        <button type="button" class="m-notes-toggle" :aria-expanded="notesOpen" @click="notesOpen = !notesOpen">
          <span class="m-notes-toggle__label">預訂須知及特別提示</span>
          <span class="m-notes-toggle__hint">{{ notesOpen ? '收起' : '展開' }}</span>
          <UIcon name="i-lucide-chevron-down" />
        </button>
        <div class="notes__body" :class="{ 'is-open': notesOpen }">
          <ul class="notes__list">
            <li v-for="note in tour.notes" :key="note">{{ note }}</li>
          </ul>
          <div class="notes__facts">
            <div><span>集合地點</span><strong>{{ tour.meetingPoint }}</strong></div>
            <div><span>出發團號</span><strong>{{ bookingCode }}</strong></div>
            <div><span>牌照資料</span><strong>旅行代理商牌照編號 {{ agencyLicenceNo }}</strong></div>
          </div>
        </div>
      </section>

      <!-- ===== 評價 ===== -->
      <section id="reviews" class="reviews anchor-section">
        <div class="section-head">
          <h2>評價</h2>
          <span class="section-head__line" />
        </div>

        <div class="reviews__summary">
          <div class="reviews__overall">
            <div class="reviews__score">
              <strong>{{ tour.reviews.score.toFixed(1) }}</strong><span>/5分</span>
            </div>
            <p class="reviews__overall-count">{{ tour.reviews.total }} 則客人評價</p>
          </div>
          <div class="reviews__good">
            <UIcon name="i-lucide-thumbs-up" />
            <strong>很好 {{ tour.reviews.goodRate }}%好評率</strong>
            <span>共 {{ tour.reviews.total }} 條客人點評</span>
          </div>
          <div class="reviews__bars">
            <div v-for="item in tour.reviews.summary" :key="item.label" class="reviews__bar">
              <span class="reviews__bar-score">{{ item.score.toFixed(1) }}</span>
              <span class="reviews__bar-label">{{ item.label }}</span>
            </div>
          </div>
        </div>

        <div class="reviews__list">
          <article v-for="(review, idx) in tour.reviews.list" :key="idx" class="review">
            <aside class="review__side">
              <span class="review__avatar"><UIcon name="i-lucide-user-round" /></span>
              <span class="review__name">{{ review.name }}</span>
              <span class="review__tag"><UIcon name="i-lucide-tag" /> {{ review.tag }}</span>
              <span class="review__code">{{ review.routeCode }}</span>
            </aside>

            <div class="review__main">
              <header class="review__head">
                <span class="review__score">{{ review.score.toFixed(1) }}</span>
                <span class="review__badge">超棒</span>
                <span v-for="s in review.scores" :key="s.label" class="review__sub">{{ s.label }} {{ s.score.toFixed(1) }}</span>
                <span class="review__date">評價於：{{ review.date }}</span>
              </header>
              <p class="review__text">{{ review.content }}</p>
              <div class="review__images">
                <NuxtImg v-for="(img, i) in review.images" :key="i" :src="img" alt="" width="120" height="120" sizes="120px" loading="lazy"></NuxtImg>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- ===== 推薦產品 ===== -->
      <section v-if="relatedTours.length" id="related" class="related anchor-section">
        <div class="section-head">
          <h2>
            <span class="heading-desktop">推薦產品</span>
            <span class="heading-mobile">推薦</span>
          </h2>
          <span class="section-head__line" />
        </div>
        <div class="related__grid">
          <ShortTourCard v-for="item in relatedTours" :key="item.id" :tour="item" />
        </div>
      </section>
    </div>

    <!-- ===== 常見問題（移動端預設收起，減少無關內容干擾） ===== -->
    <section class="m-faq">
      <button type="button" class="m-faq__toggle" :aria-expanded="faqOpen" @click="faqOpen = !faqOpen">
        <span class="m-faq__label">常見問題</span>
        <span class="m-faq__hint">{{ faqOpen ? '收起' : '查看全部' }}</span>
        <UIcon name="i-lucide-chevron-down" />
      </button>
      <FaqSection class="tour-faq" :class="{ 'is-open': faqOpen }" title="常見問題" :groups="tourFaqList" />
    </section>

    <!-- ===== 移動端底部操作欄（桌機隱藏） ===== -->
    <div class="m-actionbar">
      <button
        type="button"
        class="m-actionbar__icon"
        :class="{ 'is-active': favorited }"
        :aria-pressed="favorited"
        :aria-label="favorited ? '取消收藏' : '收藏'"
        @click="favorited = !favorited"
      >
        <UIcon name="i-lucide-heart" />
        <span>{{ favorited ? '已收藏' : '收藏' }}</span>
      </button>
      <button type="button" class="m-actionbar__icon" aria-label="分享此行程" @click="shareTour">
        <UIcon name="i-lucide-share-2" />
        <span>分享</span>
      </button>
      <a
        :href="whatsappLink"
        target="_blank"
        rel="noopener"
        class="m-actionbar__chat"
        data-track-placement="tour-actionbar"
        :data-tour-code="tour?.code"
        :data-tour-title="tour?.title"
        :data-value="totalPrice"
      >
        <NuxtImg src="/images/whatsapp.webp" alt="" width="40" height="40" sizes="24px" loading="lazy" />
        <span>聯絡客服</span>
      </a>
      <button type="button" class="m-actionbar__book" @click="openBooking">立即預訂</button>
    </div>
  </div>

  <!-- 未找到 -->
  <div v-else class="not-found">
    <div class="container">
      <h1>行程不存在</h1>
      <NuxtLink to="/category" class="btn btn-primary">返回列表</NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
import { categories, shortTours, longTours, asiaTours } from '~/data/tours'
import type { ShortTour } from '~/data/tours'
import type { CmsDateEntry } from '~/composables/useCmsTour'
import { tourFaqGroups } from '~/data/faqs'

// 內容優先取 CMS 已發佈的 FAQ 分組（scope=tour），未初始化時回退內建問答
const { groups: tourFaqList } = useCmsFaq('tour', tourFaqGroups)

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

const route = useRoute()
const tourId = computed(() => route.params.id as string)
// CMS 已發佈詳情（未初始化時回退內建資料）；stale 表示來源過期，價格 / 成團狀態改以中性文案呈現
const { tour, stale } = useCmsTour(tourId)

const track = useTrack()

// 價格免責聲明：讀 CMS global.priceDisclaimer；後台未填時使用中性預設文案
const { global: cmsGlobal } = useCmsChrome()
const DEFAULT_PRICE_DISCLAIMER = '以上價格僅供參考，實際價格及團期以門店確認為準，如有調整恕不另行通知。'
const priceDisclaimer = computed(() => cmsGlobal.value?.priceDisclaimer?.trim() || DEFAULT_PRICE_DISCLAIMER)

// 旅行社牌照號碼：讀 CMS global.brand.licenceNo，未填時回退既有牌照號
const agencyLicenceNo = computed(() => {
  const brand = (cmsGlobal.value?.brand ?? {}) as { licenceNo?: string }
  return brand.licenceNo?.trim() || '354516'
})

/** 結構化資料價格：僅採用來源確認的對外展示價（display_price_cents），且來源未過期 */
const structuredPrice = computed<number | null>(() => {
  const current = tour.value
  if (!current || current.stale) return null
  return current.dates.reduce<number | null>((min, d) => {
    if (!d.priceConfirmed || d.price == null) return min
    return min == null || d.price < min ? d.price : min
  }, null)
})

// 產品詳情瀏覽事件：同一團號僅上報一次（切換至其他團號時重新上報）
let lastTrackedTourCode = ''
watch(
  tour,
  (current) => {
    if (!current || !import.meta.client) return
    if (lastTrackedTourCode === current.code) return
    lastTrackedTourCode = current.code
    track.viewItem({
      tourCode: current.code,
      tourTitle: current.title,
      value: current.price ?? undefined
    })
  },
  { immediate: true }
)

// 標題：賣點與標題合併為一行長標題（結尾為天數，如圖 2）
const displayTitle = computed(() => {
  if (!tour.value) return ''
  const points = tour.value.highlights.join(' · ')
  return points ? `${points} ${tour.value.title}` : tour.value.title
})

// 圖片畫廊
const currentImage = ref(0)
const favorited = ref(false)

// 移動端互動狀態（與桌機共用同一份行程及選取資料）
// headerHidden 與 AppHeader 共用：向下滑隱藏、向上滑／回頂端重新顯示
const headerHidden = useState<boolean>('mobile-detail-header-hidden', () => false)
const activeTab = ref('overview')
const bookingOpen = ref(false)
const includedOpen = ref(false)
const excludedOpen = ref(false)
const notesOpen = ref(false)
const faqOpen = ref(false)

function stepImage(dir: number) {
  const total = tour.value?.gallery.length ?? 0
  if (!total) return
  currentImage.value = (currentImage.value + dir + total) % total
}

// 麵包屑
const categoryName = computed(() => categories.find(c => c.id === tour.value?.category)?.name ?? '旅行團')

const items = computed<BreadcrumbItem[]>(() => {
  const current = tour.value
  if (!current) return [{ label: '首頁', to: '/' }, { label: '行程不存在' }]
  return [
    { label: '首頁', to: '/' },
    { label: '旅行團', to: '/category' },
    { label: categoryName.value, to: `/category?cat=${current.category}` },
    { label: current.title }
  ]
})

// 每日行程：展開／收起（預設全部展開，內容留在 DOM 利於 SEO）
const expandedDays = ref<number[]>([])

function isExpanded(day: number) {
  return expandedDays.value.includes(day)
}

function toggleDay(day: number) {
  expandedDays.value = isExpanded(day)
    ? expandedDays.value.filter(item => item !== day)
    : [...expandedDays.value, day]
}

const allExpanded = computed(() =>
  tour.value ? expandedDays.value.length === tour.value.itinerary.length : false
)

function toggleAll() {
  expandedDays.value = allExpanded.value ? [] : (tour.value?.itinerary.map(day => day.day) ?? [])
}

// 分段式行程：左側 Day 導覽 + 右側分段詳情
const SEGMENT_ICONS = {
  transport: 'i-lucide-bus',
  meal: 'i-lucide-utensils',
  sight: 'i-lucide-mountain',
  hotel: 'i-lucide-hotel'
} as const

function segmentIcon(kind: keyof typeof SEGMENT_ICONS) {
  return SEGMENT_ICONS[kind] ?? 'i-lucide-circle-dot'
}

const hasSegments = computed(() => tour.value?.itinerary.some(day => day.segments?.length) ?? false)

// 移動端吸頂章節導航
const mobileTabs = computed(() => {
  if (!tour.value) return []
  return [
    { id: 'overview', label: '產品特色' },
    { id: 'itinerary', label: `${tour.value.itinerary.length}天行程` },
    { id: 'inclusions', label: '費用' },
    { id: 'notes', label: '須知' },
    { id: 'reviews', label: '評價' },
    { id: 'related', label: '推薦' }
  ]
})

function scrollToSection(id: string) {
  if (!import.meta.client) return
  const el = document.getElementById(id)
  if (!el) return
  const header = document.querySelector<HTMLElement>('.header')
  const tabs = document.querySelector<HTMLElement>('.m-tabs')
  const absTop = el.getBoundingClientRect().top + window.scrollY
  // 向上滑或 header 仍可見時，目標位置要避開 header + 吸頂章節列
  const willShowHeader = absTop < window.scrollY - 4 || (!headerHidden.value && absTop <= window.scrollY + 4)
  const offset = (willShowHeader ? (header?.offsetHeight ?? 0) : 0) + (tabs?.offsetHeight ?? 0) + 8
  const top = Math.max(0, absTop - offset)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' })
  activeTab.value = id
}

// 左側 Day 導覽：與右側內容滾動聯動
const activeDay = ref(1)
const dayPanels = ref<Record<number, HTMLElement>>({})

function setDayPanel(day: number, el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLElement) dayPanels.value[day] = el
}

function goToDay(day: number) {
  const el = dayPanels.value[day]
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - 120
  window.scrollTo({ top, behavior: 'smooth' })
}

function updateActiveDay() {
  if (!tour.value?.itinerary.length) return
  let current = tour.value.itinerary[0]!.day
  for (const day of tour.value.itinerary) {
    const el = dayPanels.value[day.day]
    if (el && el.getBoundingClientRect().top <= 140) current = day.day
  }
  activeDay.value = current
}

function updateMobileChrome() {
  if (!import.meta.client) return
  if (!tour.value) return
  const header = headerHidden.value ? null : document.querySelector<HTMLElement>('.header')
  const tabs = document.querySelector<HTMLElement>('.m-tabs')
  const probeLine = (header?.offsetHeight ?? 0) + (tabs?.offsetHeight ?? 0) + 24
  let current = mobileTabs.value[0]?.id ?? 'overview'
  for (const tab of mobileTabs.value) {
    const el = document.getElementById(tab.id)
    if (el && el.getBoundingClientRect().top <= probeLine) current = tab.id
  }
  activeTab.value = current
}

function handleWindowScroll() {
  updateActiveDay()
  updateMobileChrome()
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && bookingOpen.value) closeBooking()
}

function handleWindowResize() {
  // 從行動裝置寬度拉回桌機時，避免底部面板關閉後仍鎖住捲動
  if (import.meta.client && window.innerWidth > 768 && bookingOpen.value) closeBooking()
}

onMounted(() => {
  handleWindowScroll()
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
  window.addEventListener('keydown', handleWindowKeydown)
  window.addEventListener('resize', handleWindowResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleWindowScroll)
  window.removeEventListener('keydown', handleWindowKeydown)
  window.removeEventListener('resize', handleWindowResize)
  headerHidden.value = false
  if (import.meta.client) document.body.style.overflow = ''
})

// 出發日期日曆
const dateMap = computed(() => {
  const map = new Map<string, CmsDateEntry>()
  tour.value?.dates.forEach((d) => {
    map.set(d.date, d)
  })
  return map
})

const months = computed(() => {
  const result: { key: string, label: string }[] = []
  for (const d of tour.value?.dates ?? []) {
    const [y, m] = d.date.split('-') as [string, string]
    const key = `${y}-${m}`
    if (!result.some(item => item.key === key)) result.push({ key, label: `${y}年${Number(m)}月` })
  }
  return result
})

const activeMonth = ref('')
const selectedDate = ref('')

// 移動端快速日期列：只展示最近三個可出發日期，其餘收進「更多日期」面板
const quickDates = computed(() =>
  (tour.value?.dates ?? []).filter(d => d.available).slice(0, 3)
)

function quickDateLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()]
  return `${String(m).padStart(2, '0')}月${String(d).padStart(2, '0')}日 週${weekday}`
}

function selectQuickDate(date: string) {
  selectedDate.value = date
  const monthKey = date.slice(0, 7)
  if (months.value.some(m => m.key === monthKey)) activeMonth.value = monthKey
  openBooking()
}

function openBooking() {
  bookingOpen.value = true
  if (import.meta.client) document.body.style.overflow = 'hidden'
}

function closeBooking() {
  bookingOpen.value = false
  if (import.meta.client) document.body.style.overflow = ''
}

function stepMonth(dir: number) {
  if (!months.value.length) return
  const idx = months.value.findIndex(m => m.key === activeMonth.value)
  const next = Math.min(months.value.length - 1, Math.max(0, (idx === -1 ? 0 : idx) + dir))
  activeMonth.value = months.value[next]!.key
}

// 成團狀態：沿用後端團期狀態文案（已成團 / 快將成團）；來源過期時無狀態可顯示
function statusOf(date: string): 'full' | 'soon' | undefined {
  const label = dateMap.value.get(date)?.statusLabel
  if (!label) return undefined
  if (label.includes('已成團')) return 'full'
  if (label.includes('快將') || label.includes('少量') || label.includes('即將')) return 'soon'
  return undefined
}

interface CalendarCell {
  key: string
  day?: number
  date?: string
  price?: number | null
  available?: boolean
  status?: 'full' | 'soon'
  deal?: boolean
}

const calendarCells = computed<CalendarCell[]>(() => {
  if (!activeMonth.value) return []
  const [y, m] = activeMonth.value.split('-').map(Number) as [number, number]
  const firstWeekday = new Date(y, m - 1, 1).getDay()
  const daysInMonth = new Date(y, m, 0).getDate()
  const cells: CalendarCell[] = []
  for (let i = 0; i < firstWeekday; i++) cells.push({ key: `blank-${i}` })
  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const entry = dateMap.value.get(date)
    cells.push({
      key: date,
      day,
      date,
      price: entry?.price,
      available: entry?.available ?? false,
      status: statusOf(date),
      deal: !!entry?.available && entry.price != null && entry.price === tour.value?.price
    })
  }
  return cells
})

const selectedDateLabel = computed(() => {
  if (!selectedDate.value) return '請選擇日期'
  const [y, m, d] = selectedDate.value.split('-').map(Number) as [number, number, number]
  const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()]
  return `${y}年${m}月${d}日（星期${weekday}）`
})

const selectedDatePrice = computed<number | null>(() => {
  const fromDate = dateMap.value.get(selectedDate.value)?.price
  if (fromDate != null) return fromDate
  return tour.value?.price ?? null
})

const bookingCode = computed(() => {
  const current = tour.value
  if (!current) return ''
  if (!selectedDate.value) return current.code
  return `${current.code}-${selectedDate.value.slice(2).replace(/-/g, '')}`
})

// 報名人數
const adults = ref(2)
const children = ref(0)
const rooms = ref(1)

const totalPrice = computed<number | null>(() => {
  const adultPrice = selectedDatePrice.value
  if (adultPrice == null) return null
  const childPrice = Math.round(adultPrice * 0.8)
  return adultPrice * adults.value + childPrice * children.value
})

const whatsappLink = computed(() => {
  const current = tour.value
  if (!current) return '#'
  const message = `你好，我想報名「${current.title}」（團號：${bookingCode.value}），出發日期：${selectedDateLabel.value}，成人 ${adults.value} 位、小童 ${children.value} 位，房間 ${rooms.value} 間。`
  return `https://api.whatsapp.com/send/?phone=85267374688&text=${encodeURIComponent(message)}`
})

async function shareTour() {
  if (!import.meta.client) return
  const shareData = { title: tour.value?.title ?? '旅遊360', url: window.location.href }
  if (navigator.share) {
    try {
      await navigator.share(shareData)
    } catch {
      // 使用者取消分享，無需處理
    }
    return
  }
  await navigator.clipboard?.writeText(shareData.url)
}

// 推薦產品：取自首頁三大板塊（廣東短線 / 中國長線 / 亞洲系列），同板塊優先
const relatedTours = computed<ShortTour[]>(() => {
  const id = tourId.value
  const pools: ShortTour[][] = [shortTours, longTours, asiaTours]
  const currentPool = pools.find(pool => pool.some(t => t.id === id))
  const same = currentPool?.filter(t => t.id !== id) ?? []
  const others = pools.filter(pool => pool !== currentPool).flat()
  return [...same, ...others].slice(0, 4)
})

// 切換產品時重置狀態
watch(tourId, () => {
  currentImage.value = 0
  favorited.value = false
  adults.value = 2
  children.value = 0
  rooms.value = 1
  headerHidden.value = false
  activeTab.value = 'overview'
  includedOpen.value = false
  excludedOpen.value = false
  notesOpen.value = false
  faqOpen.value = false
  closeBooking()
})

watch(tour, (current) => {
  if (!current) return
  expandedDays.value = current.itinerary.map(day => day.day)
  activeDay.value = current.itinerary[0]?.day ?? 1
  const firstAvailable = current.dates.find(d => d.available)?.date ?? ''
  selectedDate.value = firstAvailable
  const monthKey = firstAvailable.slice(0, 7)
  activeMonth.value = months.value.some(m => m.key === monthKey)
    ? monthKey
    : (months.value[0]?.key ?? '')
}, { immediate: true })

const siteUrl = String(useRuntimeConfig().public.siteUrl)

useHead(() => {
  const current = tour.value
  if (!current) {
    return { title: '行程不存在 | 旅遊360' }
  }
  // 價格口徑：來源過期或缺價時不輸出 offers，避免結構化資料與前台中性文案不一致
  const product: Record<string, unknown> = {
    '@type': 'Product',
    name: current.title,
    description: current.subtitle,
    image: current.gallery,
    brand: { '@type': 'Brand', name: '旅遊360' }
  }
  // 無經授權的真實評價來源，不輸出 AggregateRating / review（方案 §9.3）
  if (structuredPrice.value != null) {
    product.offers = {
      '@type': 'Offer',
      price: structuredPrice.value,
      priceCurrency: 'HKD',
      availability: 'https://schema.org/InStock'
    }
  }
  return {
    title: `${current.title} | 旅遊360`,
    meta: [
      { name: 'description', content: `${current.title}：${current.subtitle}。${current.highlight}` }
    ],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: jsonLdGraph([product, breadcrumbSchema(siteUrl, items.value)])
      }
    ]
  }
})
</script>

<style scoped>
.tour-detail {
  --line: #e6e8ea;
  --line-soft: #eef0f2;
  --text: #1f2328;
  --muted: #8a9099;
  --gold: #bf9b52;
  --accent: #e8622c;
  --green: #16a34a;
  --ink: #1f2a24;

  padding: 8px 0 72px;
  background: #f7f8f7;
  color: var(--text);
}

.crumbs {
  margin: 16px 0;
}

/* A7：來源過期提示 */
.stale-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid #f0d9b8;
  border-radius: 10px;
  background: #fdf6ec;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: #8a5a1f;
}

.stale-notice__icon {
  flex-shrink: 0;
  font-size: 1rem;
  color: #c07f2f;
}

/* 詳情頁加寬至約 1536px（僅本頁生效，不影響全站 .container） */
.tour-detail .container {
  max-width: 1536px;
}

/* ===== 區塊標題（細線延伸） ===== */
.section-head {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 20px;
}

.section-head h2 {
  flex-shrink: 0;
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--text);
}

.section-head__line {
  flex: 1;
  height: 1px;
  background: var(--line);
}

.section-head__action {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #327c93;
  cursor: pointer;
  transition: var(--transition);
}

.section-head__action:hover {
  color: var(--ink);
}

/* ===== 產品摘要 ===== */
.summary {
  margin-bottom: 40px;
}

.summary__grid {
  display: grid;
  /* 左欄縮窄；右欄固定 480px 不變 */
  grid-template-columns: minmax(0, 860px) 480px;
  gap: 28px;
  justify-content: space-between;
  /* 讓左右兩欄等高：較矮的一欄自動撐到與較高的一欄相同高度 */
  align-items: stretch;
}

/* 右側卡片：承載標題、資訊行、行程特色、集合地點與預訂控件 */
.summary__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.summary__title {
  margin-bottom: 10px;
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--text);
}

/* 標題下方信息行：團號 / 評分 / 標籤 + 圖標按鈕組 */
.summary__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.summary__bar-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.summary__code {
  padding: 3px 10px;
  border-radius: 4px;
  background: #f2f4f6;
  font-size: 0.75rem;
  font-weight: 600;
  color: #5a646d;
}

.summary__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border: 1px solid #b9dcff;
  border-radius: 4px;
  background: #eaf3fd;
  color: #2b7fd4;
  font-size: 0.75rem;
  font-weight: 600;
}

.summary__badge--score {
  border-color: #b6e7c9;
  background: #e9f9ef;
  color: #16a34a;
}

.summary__bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 圖標按鈕（分享 / 收藏 / WhatsApp） */
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--muted);
  font-size: 1rem;
  cursor: pointer;
  transition: var(--transition);
}

.icon-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.icon-btn.is-active {
  border-color: var(--accent);
  background: #fff5f0;
  color: var(--accent);
}

.icon-btn--wa {
  border-color: #c9ead4;
}

.icon-btn--wa img {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

/* 行程特色（卡片內可滾動區） */
.summary__features {
  max-height: 240px;
  overflow-y: auto;
  padding: 14px 16px;
  border: 1px solid var(--line-soft);
  border-radius: 8px;
  background: #fff;
}

.summary__features-title {
  margin-bottom: 8px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--text);
}

.summary__feature-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.summary__feature-list li {
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--text);
}

.summary__feature-list li::before {
  content: '★';
  margin-right: 6px;
  color: var(--gold);
}

/* 集合地點 */
.summary__meeting-label {
  display: block;
  margin-bottom: 4px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--text);
}

.summary__meeting-text {
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--muted);
}

/* 畫廊 */
.gallery {
  min-width: 0;
}

.gallery__main {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 10px;
  overflow: hidden;
  background: #eef1f5;
}

.gallery__main img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gallery__nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  color: var(--text);
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
}

.gallery__nav:hover {
  background: #fff;
  color: var(--accent);
}

.gallery__nav--prev {
  left: 10px;
}

.gallery__nav--next {
  right: 10px;
}

.gallery__counter {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 2px 10px;
  border-radius: 20px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 0.75rem;
}

.gallery__thumbs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.thumb {
  flex: 1;
  min-width: 0;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  opacity: 0.65;
  transition: var(--transition);
}

.thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb.active,
.thumb:hover {
  border-color: var(--accent);
  opacity: 1;
}

/* 桌機：左側畫廊撐滿右欄高度，主圖以 cover 裁切填充（不變形），縮略圖保持 4:3 貼底 */
@media (min-width: 1101px) {
  .gallery {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .gallery__main {
    flex: 1 1 auto;
    min-height: 300px;
    aspect-ratio: auto;
  }

  /* 主圖以 contain 完整顯示（不裁切、不變形），多餘高度用底色填滿
     若希望「填滿不留白」可改回 cover（會裁切海報左右） */
  .gallery__main img {
    object-fit: contain;
  }

  .gallery__thumbs {
    flex: 0 0 auto;
  }
}

/* ===== 預訂面板（置於右側卡片內） ===== */
.booking__price-main {
  display: flex;
  align-items: baseline;
  gap: 2px;
  color: var(--accent);
}

.booking__currency {
  font-size: 1rem;
  font-weight: 600;
}

.booking__amount {
  font-size: 1.9rem;
  font-weight: 800;
  line-height: 1.1;
}

.booking__amount--ask {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--muted);
}

.booking__unit {
  font-size: 0.8125rem;
  color: var(--muted);
}

.booking__discount {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.booking__original {
  font-size: 0.75rem;
  color: var(--muted);
  text-decoration: line-through;
}

.booking__save {
  padding: 1px 6px;
  border-radius: 4px;
  background: #ffece3;
  color: var(--accent);
  font-size: 0.6875rem;
  font-weight: 600;
}

.booking__sold {
  margin-top: 6px;
  font-size: 0.75rem;
  color: var(--muted);
}

.booking__disclaimer {
  margin-top: 4px;
  font-size: 0.6875rem;
  line-height: 1.5;
  color: var(--muted);
}

/* 日曆 */
.calendar {
  padding-top: 12px;
  border-top: 1px solid var(--line-soft);
}

.calendar__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.calendar__nav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  color: var(--muted);
  cursor: pointer;
  transition: var(--transition);
}

.calendar__nav:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.calendar__tabs {
  display: flex;
  gap: 4px;
}

.calendar__tab {
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--muted);
  cursor: pointer;
  transition: var(--transition);
}

.calendar__tab.active {
  background: var(--ink);
  color: #fff;
}

.calendar__week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 4px;
  text-align: center;
  font-size: 0.6875rem;
  color: var(--muted);
}

.calendar__days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
}

.day-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-height: 42px;
  padding: 3px 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  font-size: 0.6875rem;
  line-height: 1.15;
  color: #c4c9ce;
}

.day-cell.is-blank {
  visibility: hidden;
}

.day-cell__top {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 10px;
}

.day-cell__deal {
  padding: 0 3px;
  border-radius: 3px;
  background: #ffece3;
  color: var(--accent);
  font-size: 0.5625rem;
  font-weight: 700;
}

.day-cell__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.day-cell__dot.is-full {
  background: var(--green);
}

.day-cell__dot.is-soon {
  background: #f0a020;
}

.day-cell__num {
  font-size: 0.8125rem;
  font-weight: 600;
}

.day-cell__price {
  font-size: 0.625rem;
}

.day-cell.is-available {
  background: #f7f8f7;
  color: var(--text);
  cursor: pointer;
}

.day-cell.is-available:hover {
  border-color: var(--accent);
}

.day-cell.is-available .day-cell__price {
  color: var(--accent);
  font-weight: 600;
}

.day-cell.is-selected {
  border-color: var(--accent);
  background: #fff5f0;
}

.day-cell.is-selected .day-cell__num,
.day-cell.is-selected .day-cell__price {
  color: var(--accent);
}

.day-cell:disabled {
  cursor: default;
}

.calendar__legend {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
  margin-top: 10px;
  font-size: 0.6875rem;
  color: var(--muted);
}

.calendar__legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.legend-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.legend-dot.is-full {
  background: var(--green);
}

.legend-dot.is-soon {
  background: #f0a020;
}

/* 報名面板 */
.booking__panel {
  padding-top: 16px;
  border-top: 1px solid var(--line-soft);
}

.booking__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 0;
  font-size: 0.75rem;
  color: var(--muted);
}

.booking__row strong {
  color: var(--text);
  font-weight: 600;
  text-align: right;
}

.counter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0;
  font-size: 0.8125rem;
  color: var(--text);
}

.counter {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
}

.counter button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: #fff;
  font-size: 1rem;
  color: var(--ink);
  cursor: pointer;
  transition: var(--transition);
}

.counter button:hover:not(:disabled) {
  background: #eef0f2;
}

.counter button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.counter span {
  min-width: 32px;
  text-align: center;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
}

.booking__total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 4px;
  padding: 12px 0;
  border-top: 1px dashed var(--line);
  font-size: 0.8125rem;
  color: var(--muted);
}

.booking__total strong {
  font-size: 1.375rem;
  font-weight: 800;
  color: var(--accent);
}

.booking__cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 48px;
  border-radius: 10px;
  background: var(--ink);
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  transition: var(--transition);
}

.booking__cta:hover {
  background: #2c3b33;
}

/* ===== 行程概覽 ===== */
.overview {
  margin-bottom: 40px;
}

/* 左側文字 / 右側圖片 */
.overview__layout {
  display: flex;
  align-items: stretch;
  gap: 48px;
}

.overview__features {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.overview__image {
  display: block;
  flex: 0 0 42%;
  /* 圖片為 replaced element，預設 min-width:auto 會取固有寬度而拒絕縮小，
     會把左側文字欄擠成單字寬；故明確覆寫 */
  width: 42%;
  min-width: 0;
  max-width: 42%;
  object-fit: cover;
  border-radius: 12px;
}

.feature-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--line-soft);
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--text);
}

.feature-card__icon {
  color: var(--gold);
}

.feature-card__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.feature-card__list li {
  position: relative;
  padding-left: 18px;
  font-size: 0.875rem;
  line-height: 1.75;
  color: var(--text);
}

.feature-card__list li::before {
  content: '✦';
  position: absolute;
  left: 0;
  color: var(--gold);
  font-size: 0.75rem;
}

/* ===== 每日行程 ===== */
.itinerary {
  margin-bottom: 40px;
}

.timeline {
  display: flex;
  flex-direction: column;
}

.timeline__item {
  position: relative;
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  padding-bottom: 20px;
}

.timeline__item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 38px;
  top: 46px;
  bottom: -2px;
  border-left: 2px dashed #d9dee2;
}

.timeline__marker {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-top: 18px;
}

.timeline__num {
  font-size: 0.6875rem;
  color: var(--muted);
  white-space: nowrap;
}

.timeline__dot {
  width: 14px;
  height: 14px;
  border: 2px solid var(--gold);
  border-radius: 50%;
  background: #fff;
}

.day-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}

.day-card__head {
  display: flex;
  align-items: center;
  gap: 18px;
  width: 100%;
  padding: 0;
  text-align: left;
  background: transparent;
  cursor: pointer;
}

.day-card__thumb {
  width: 150px;
  height: 118px;
  flex-shrink: 0;
  object-fit: cover;
}

.day-card__intro {
  flex: 1;
  min-width: 0;
  padding: 14px 0;
}

.day-card__no {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--muted);
}

.day-card__title {
  margin: 4px 0 6px;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--text);
}

.day-card__route {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  color: var(--muted);
}

.day-card__pin {
  flex-shrink: 0;
  color: var(--gold);
}

.day-card__toggle {
  margin: 0 20px;
  flex-shrink: 0;
  color: var(--gold);
  font-size: 1.125rem;
}

.day-card__body {
  padding: 0 24px 22px;
  border-top: 1px solid var(--line-soft);
}

.day-card__route-en {
  padding: 16px 0 10px;
  font-size: 0.875rem;
  letter-spacing: 0.02em;
  color: #5f6b74;
}

.day-card__content {
  font-size: 0.875rem;
  line-height: 1.9;
  color: #4a545c;
}

.day-card__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px solid var(--line-soft);
}

.fact__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--text);
}

.fact__title svg {
  color: var(--gold);
}

.fact p {
  font-size: 0.8125rem;
  line-height: 1.8;
  color: #5f6b74;
}

.day-card__note {
  margin-top: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #fff5f0;
  font-size: 0.8125rem;
  line-height: 1.7;
  color: #d0451b;
}

/* ===== 每日行程：分段式（左側 Day 導覽 + 右側分段詳情） ===== */
.day-detail {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 24px;
}

.day-nav {
  position: sticky;
  top: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-self: start;
}

.day-nav__item {
  padding: 10px 0;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
  transition: var(--transition);
}

.day-nav__item:hover {
  border-color: #2b7fd4;
  color: #2b7fd4;
}

.day-nav__item.active {
  border-color: #2b7fd4;
  background: #2b7fd4;
  color: #fff;
}

.day-detail__body {
  min-width: 0;
}

/* 各天內容連續排列，天與天之間以細線分隔 */
.day-panel + .day-panel {
  margin-top: 40px;
  padding-top: 36px;
  border-top: 1px solid var(--line-soft);
}

.day-route {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
  margin-bottom: 22px;
  background: #f2f4f6;
  border-radius: 8px;
}

.day-route__badge {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 6px;
  background: #2b7fd4;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 700;
}

.day-route__text {
  font-size: 0.875rem;
  line-height: 1.85;
  color: #4a545c;
}

.seg {
  margin-bottom: 22px;
}

.seg__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.seg__icon {
  flex-shrink: 0;
  font-size: 1.125rem;
  color: var(--muted);
}

.seg__period {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text);
}

.seg__body {
  padding-left: 30px;
}

.seg__duration {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  font-size: 0.8125rem;
  color: var(--muted);
}

.seg__text {
  font-size: 0.875rem;
  line-height: 1.85;
  color: #4a545c;
}

.seg__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--text);
}

.seg__ticket {
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--muted);
}

.seg__score {
  padding: 1px 8px;
  border-radius: 4px;
  background: #2b7fd4;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}

.seg__type {
  padding: 1px 8px;
  border: 1px solid #b9dcff;
  border-radius: 4px;
  background: #eaf3fd;
  color: #2b7fd4;
  font-size: 0.75rem;
  font-weight: 600;
}

.seg__hearts {
  color: #f0a020;
  font-size: 0.8125rem;
  letter-spacing: 1px;
}

.seg__images {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}

.seg__images--single {
  grid-template-columns: minmax(0, 420px);
}

.seg__figure {
  position: relative;
  aspect-ratio: 16 / 11;
  border-radius: 8px;
  overflow: hidden;
  background: #eef1f5;
}

.seg__figure img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.seg__figure figcaption {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 6px 10px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.68));
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
}

.seg__desc {
  font-size: 0.8125rem;
  line-height: 1.85;
  color: var(--muted);
}

/* ===== 費用說明 ===== */
.inclusion {
  margin-bottom: 40px;
}

.inclusion__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.inclusion__col {
  padding: 20px 24px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.inclusion__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  font-size: 1rem;
  font-weight: 700;
}

.inclusion__title.is-included {
  color: var(--green);
}

.inclusion__title.is-excluded {
  color: #d0451b;
}

.inclusion__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.inclusion__list li {
  position: relative;
  padding-left: 16px;
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--text);
}

.inclusion__list li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 0.7em;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--gold);
}

/* ===== 預訂須知 ===== */
.notes {
  margin-bottom: 40px;
}

.notes__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.notes__list li {
  position: relative;
  padding-left: 16px;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--text);
}

.notes__list li::before {
  content: '•';
  position: absolute;
  left: 2px;
  color: var(--gold);
  font-weight: 700;
}

.notes__facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.notes__facts div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.8125rem;
}

.notes__facts span {
  color: var(--muted);
}

.notes__facts strong {
  color: var(--text);
  font-weight: 600;
}

/* ===== 評價 ===== */
.reviews {
  margin-bottom: 40px;
}

.reviews__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px 28px;
  padding: 20px 24px;
  margin-bottom: 20px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.reviews__overall {
  padding-right: 28px;
  border-right: 1px solid var(--line-soft);
}

.reviews__score {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  color: var(--text);
}

.reviews__score strong {
  font-size: 2.5rem;
  font-weight: 800;
  line-height: 1;
}

.reviews__score span {
  font-size: 0.8125rem;
  color: var(--muted);
}

.reviews__overall-count {
  margin-top: 4px;
  font-size: 0.75rem;
  color: var(--muted);
}

.reviews__good {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.75rem;
  color: var(--muted);
}

.reviews__good svg {
  color: var(--accent);
  font-size: 1.25rem;
}

.reviews__good strong {
  font-size: 1rem;
  color: var(--text);
}

.reviews__bars {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  margin-left: auto;
}

.reviews__bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.reviews__bar-score {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--text);
}

.reviews__bar-label {
  font-size: 0.6875rem;
  color: var(--muted);
}

.reviews__list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.review {
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr);
  gap: 24px;
  padding: 20px 24px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.review__side {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--muted);
}

.review__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 4px;
  border-radius: 50%;
  background: #eef0f2;
  color: #a7b0b7;
  font-size: 1.25rem;
}

.review__name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text);
}

.review__tag,
.review__code {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.review__main {
  min-width: 0;
}

.review__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 10px;
}

.review__score {
  font-size: 1.125rem;
  font-weight: 800;
  color: #2b7fd4;
}

.review__badge {
  padding: 1px 6px;
  border-radius: 4px;
  background: #eaf3fd;
  color: #2b7fd4;
  font-size: 0.6875rem;
  font-weight: 600;
}

.review__sub {
  font-size: 0.75rem;
  color: var(--muted);
}

.review__date {
  margin-left: auto;
  font-size: 0.75rem;
  color: var(--muted);
}

.review__text {
  font-size: 0.875rem;
  line-height: 1.9;
  color: #4a545c;
}

.review__images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.review__images img {
  width: 96px;
  height: 72px;
  object-fit: cover;
  border-radius: 8px;
}

/* ===== 推薦產品 ===== */
.related__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

/* ===== 常見問題 ===== */
.tour-faq {
  margin-top: 40px;
}

/* ===== 未找到 ===== */
.not-found {
  padding: 120px 0;
  text-align: center;
}

.not-found h1 {
  margin-bottom: 24px;
  font-size: 2rem;
}

/* ===== 響應式 ===== */
@media (max-width: 1100px) {
  .summary__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .related__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .reviews__bars {
    margin-left: 0;
  }

  .review {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
}

@media (max-width: 768px) {
  .summary {
    margin-bottom: 28px;
  }

  .summary__card {
    padding: 16px;
  }

  .summary__title {
    font-size: 1.25rem;
  }

  .summary__grid {
    gap: 16px;
  }

  .overview__layout {
    flex-direction: column;
    gap: 24px;
  }

  .inclusion__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .overview__image {
    flex: 0 0 auto;
    width: 100%;
    max-width: 100%;
    aspect-ratio: 16 / 10;
  }

  .timeline__item {
    grid-template-columns: 52px minmax(0, 1fr);
  }

  .timeline__item:not(:last-child)::before {
    left: 26px;
  }

  .day-card__thumb {
    width: 104px;
    height: 96px;
  }

  .day-card__toggle {
    margin: 0 14px;
  }

  .day-card__body {
    padding: 0 16px 18px;
  }

  .day-card__facts {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  .notes__facts {
    grid-template-columns: minmax(0, 1fr);
  }

  .related__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .review__head {
    gap: 6px 10px;
  }

  .review__date {
    margin-left: 0;
    width: 100%;
  }

  .day-detail {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  .day-nav {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }

  .day-nav__item {
    flex: 1;
    min-width: 72px;
  }

  .seg__images {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .seg__images--single {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .tour-detail {
    padding: 4px 0 48px;
  }

  .crumbs {
    margin: 12px 0;
  }

  .summary {
    margin-bottom: 32px;
  }

  .summary__card {
    gap: 14px;
    padding: 14px;
  }

  .summary__title {
    font-size: 1.15rem;
  }

  .gallery__main {
    border-radius: 8px;
  }

  .gallery__nav {
    width: 32px;
    height: 32px;
  }

  .gallery__thumbs {
    gap: 6px;
  }

  .calendar__tab {
    padding: 4px 10px;
    font-size: 0.75rem;
  }

  /* 區塊標題：縮小字級與間距 */
  .section-head {
    gap: 12px;
    margin-bottom: 16px;
  }

  .section-head h2 {
    font-size: 1.25rem;
  }

  .overview,
  .reviews {
    margin-bottom: 32px;
  }

  /* 行程日數導覽：行動端改為單行橫向滑動 */
  .day-nav {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 4px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  .day-nav::-webkit-scrollbar {
    display: none;
  }

  .day-nav__item {
    flex: 0 0 auto;
    min-width: 64px;
  }

  /* 評價摘要：由橫向改為直向堆疊 */
  .reviews__summary {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
    padding: 16px;
  }

  .reviews__overall {
    padding-right: 0;
    padding-bottom: 12px;
    border-right: none;
    border-bottom: 1px solid var(--line-soft);
  }

  .reviews__score strong {
    font-size: 2rem;
  }

  /* 單筆評價：作者資訊改為橫向排列 */
  .review {
    padding: 16px;
  }

  .review__side {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
  }

  .review__avatar {
    width: 32px;
    height: 32px;
    margin-bottom: 0;
    font-size: 1rem;
  }

  .review__images img {
    width: 84px;
    height: 62px;
  }

  .related__grid {
    gap: 14px;
  }

  .tour-faq {
    margin-top: 32px;
  }

  .not-found {
    padding: 80px 0;
  }
}

/* ==========================================================================
   移動端產品詳情（≤768px）
   參考永安旅遊移動詳情：沉浸式畫廊、快速日期列、吸頂章節導航、
   底部操作欄、底部日期／人數面板與可折疊的長內容。
   以下規則置於最後，只在移動寬度生效，不影響桌機版。
   ========================================================================== */

/* 移動端專用控件：桌機隱藏 */
.m-dates,
.m-tabs,
.m-actionbar,
.m-ask,
.m-faq__toggle,
.m-notes-toggle,
.inclusion__chevron,
.inclusion__count,
.summary__sold-inline,
.summary__tags,
.summary__review-link,
.summary__title-mobile,
.heading-mobile,
.booking-drawer__backdrop,
.booking-drawer__head,
.booking-drawer__summary,
.booking-drawer__grabber {
  display: none;
}

/* 日期／人數：桌機仍沿用原本的右側內嵌版面 */
.booking-drawer,
.booking-drawer__panel,
.booking-drawer__scroll,
.booking-drawer__footer {
  display: contents;
}

.notes__body {
  display: block;
}

.inclusion__toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: default;
}

@media (max-width: 768px) {
  /* ---------- 頁面基礎 ---------- */
  .tour-detail {
    --m-blue: #1677ff;
    --m-blue-deep: #0f65e0;
    --m-blue-soft: #edf6ff;
    --m-orange: #ef5a24;
    --m-line: #edf0f3;
    --m-tabs-h: 48px;

    margin: 0;
    padding: 0 0 calc(84px + env(safe-area-inset-bottom));
    background: #f2f4f7;
    color: #1f2328;
    font-size: 14px;
    line-height: 1.55;
    letter-spacing: 0;
    overflow-x: clip;
  }

  /* 全寬滿版區塊：移除桌機容器左右留白，由各區塊自行控制內距 */
  .tour-detail .container {
    max-width: none;
    padding: 0;
  }

  .crumbs {
    display: none;
  }

  .anchor-section {
    scroll-margin-top: calc(var(--header-height-mobile) + var(--m-tabs-h) + 8px);
  }

  /* ---------- 畫廊：滿版主圖 + 可橫滑縮圖 ---------- */
  .summary {
    margin: 0 0 8px;
    padding: 0 0 14px;
    background: #fff;
  }

  .summary__grid {
    display: block;
  }

  .gallery {
    margin: 0;
  }

  .gallery__main {
    aspect-ratio: 4 / 3;
    border-radius: 0;
    background: #e8edf3;
  }

  .gallery__nav {
    width: 30px;
    height: 30px;
    font-size: 17px;
    background: rgba(255, 255, 255, 0.88);
    box-shadow: 0 1px 6px rgba(15, 23, 42, 0.18);
  }

  .gallery__nav--prev {
    left: 8px;
  }

  .gallery__nav--next {
    right: 8px;
  }

  .gallery__counter {
    right: 10px;
    bottom: 10px;
    padding: 2px 9px;
    background: rgba(15, 23, 42, 0.62);
    font-size: 12px;
    line-height: 1.5;
  }

  .gallery__thumbs {
    gap: 6px;
    margin: 8px 12px 0;
    padding-bottom: 1px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .gallery__thumbs::-webkit-scrollbar {
    display: none;
  }

  .thumb {
    flex: 0 0 68px;
    width: 68px;
    border-radius: 6px;
    opacity: 0.72;
  }

  .thumb.active,
  .thumb:hover {
    border-color: var(--m-blue);
    opacity: 1;
  }

  /* ---------- 摘要卡：團號 → 標題 → 標籤 → 價格 → 評價 ---------- */
  .summary__card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 14px 16px 0;
    background: #fff;
    border: 0;
    border-radius: 0;
  }

  .summary__bar {
    order: 1;
    flex-wrap: nowrap;
    justify-content: flex-start;
    gap: 8px;
  }

  .summary__bar-info {
    flex: 1;
    flex-wrap: nowrap;
    gap: 8px;
    min-width: 0;
  }

  .summary__bar-actions {
    display: none;
  }

  .summary__code {
    padding: 0;
    background: transparent;
    border-radius: 0;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.5;
    color: #7a838c;
    white-space: nowrap;
  }

  .summary__badge {
    gap: 3px;
    padding: 1px 7px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
  }

  .summary__badge svg {
    width: 12px;
    height: 12px;
  }

  .summary__sold-inline {
    display: inline;
    margin-left: auto;
    font-size: 12px;
    line-height: 1.5;
    color: #8a9099;
    white-space: nowrap;
  }

  .summary__title {
    order: 2;
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    line-height: 1.5;
    letter-spacing: -0.005em;
    color: #1f2328;
  }

  .summary__title-desktop {
    display: none;
  }

  .summary__title-mobile {
    display: inline;
  }

  .summary__tags {
    order: 3;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .summary__tag {
    padding: 1px 8px;
    border: 1px solid #cfe4ff;
    border-radius: 4px;
    background: #f0f7ff;
    color: #1677ff;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.55;
  }

  .booking__price {
    order: 4;
    padding: 0;
  }

  .booking__price-main {
    gap: 0 3px;
    color: var(--m-orange);
  }

  .booking__currency {
    font-size: 15px;
    font-weight: 700;
  }

  .booking__amount {
    font-size: 32px;
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }

  .booking__unit {
    margin-left: 2px;
    font-size: 12px;
    color: #8a9099;
  }

  .booking__discount {
    gap: 8px;
    margin-top: 2px;
  }

  .booking__original {
    font-size: 12px;
    color: #9aa1a8;
  }

  .booking__save {
    padding: 1px 6px;
    border-radius: 4px;
    background: #fff1ea;
    color: #e8622c;
    font-size: 11px;
  }

  .booking__sold {
    display: none;
  }

  .summary__review-link {
    order: 5;
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 9px 0;
    border: 0;
    border-top: 1px solid var(--m-line);
    border-bottom: 1px solid var(--m-line);
    background: transparent;
    color: #555f68;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .summary__review-score {
    display: inline-flex;
    align-items: baseline;
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--m-blue);
    color: #fff;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
  }

  .summary__review-score small {
    margin-left: 1px;
    font-size: 11px;
    font-weight: 500;
  }

  .summary__review-good {
    font-size: 13px;
    font-weight: 500;
    color: var(--m-blue);
  }

  .summary__review-count {
    font-size: 13px;
    color: #7a838c;
  }

  .summary__review-link > svg {
    width: 16px;
    height: 16px;
    margin-left: auto;
    color: #a0a7ae;
  }

  .summary__meeting {
    display: none;
  }

  /* ---------- 快速日期列 ---------- */
  .m-dates {
    display: flex;
    align-items: stretch;
    gap: 0;
    margin: 0 0 8px;
    padding: 10px 0;
    background: #fff;
    border-top: 1px solid var(--m-line);
  }

  .m-dates__label {
    flex: 0 0 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-left: 4px;
    writing-mode: vertical-rl;
    text-orientation: upright;
    font-size: 11px;
    line-height: 1.2;
    letter-spacing: 1px;
    color: #8a9099;
  }

  .m-dates__scroll {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    gap: 6px;
    padding: 0 4px 0 2px;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-snap-type: x proximity;
  }

  .m-dates__scroll::-webkit-scrollbar {
    display: none;
  }

  .m-date {
    flex: 1 0 104px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 6px 9px;
    border: 1px solid #e3e7ec;
    border-radius: 3px;
    background: #fff;
    color: #3f4a54;
    font: inherit;
    text-align: left;
    scroll-snap-align: start;
    cursor: pointer;
  }

  .m-date__day {
    font-size: 12px;
    line-height: 1.35;
    white-space: nowrap;
  }

  .m-date__price {
    font-size: 12px;
    font-weight: 600;
    line-height: 1.4;
    color: #f26b38;
    white-space: nowrap;
  }

  .m-date.is-active {
    border-color: var(--m-blue);
    background: #f0f7ff;
    box-shadow: inset 0 0 0 1px var(--m-blue);
  }

  .m-date.is-active .m-date__day {
    color: var(--m-blue);
    font-weight: 600;
  }

  .m-dates__more {
    flex: 0 0 38px;
    padding: 0 2px;
    border: 0;
    background: #fff;
    color: var(--m-blue);
    font: inherit;
    font-size: 12px;
    line-height: 1.4;
    text-align: center;
    cursor: pointer;
  }

  /* ---------- 吸頂章節導航 ---------- */
  .m-tabs {
    position: sticky;
    top: var(--header-height-mobile);
    z-index: 990;
    display: flex;
    align-items: stretch;
    height: var(--m-tabs-h);
    margin: 0 0 8px;
    overflow-x: auto;
    scrollbar-width: none;
    background: rgba(255, 255, 255, 0.98);
    box-shadow: 0 1px 0 var(--m-line);
    backdrop-filter: blur(10px);
    transition: top 0.28s ease;
  }

  .tour-detail.is-header-hidden .m-tabs {
    top: 0;
  }

  .m-tabs::-webkit-scrollbar {
    display: none;
  }

  .m-tab {
    position: relative;
    flex: 1 0 62px;
    min-width: 0;
    height: var(--m-tabs-h);
    padding: 0 4px;
    border: 0;
    background: transparent;
    color: #3c4650;
    font: inherit;
    font-size: 13.5px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
  }

  .m-tab.is-active {
    color: var(--m-blue);
    font-weight: 600;
  }

  .m-tab.is-active::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 50%;
    width: 30px;
    height: 3px;
    border-radius: 2px 2px 0 0;
    background: var(--m-blue);
    transform: translateX(-50%);
  }

  /* ---------- 各內容區塊：白底、通欄、細間隔 ---------- */
  .overview,
  .itinerary,
  .inclusion,
  .notes,
  .reviews,
  .related {
    margin: 0 0 8px;
    padding: 18px 16px 16px;
    background: #fff;
    border-radius: 0;
  }

  .section-head {
    position: relative;
    justify-content: center;
    gap: 0;
    margin-bottom: 14px;
  }

  .section-head h2 {
    font-size: 18px;
    font-weight: 700;
    line-height: 1.45;
    letter-spacing: 0.02em;
    text-align: center;
    color: #1f2328;
  }

  .section-head__line {
    display: none;
  }

  .heading-desktop {
    display: none;
  }

  .heading-mobile {
    display: inline;
  }

  .section-head__action {
    position: absolute;
    top: 50%;
    right: 0;
    gap: 2px;
    font-size: 12px;
    transform: translateY(-50%);
  }

  .section-head__action svg {
    width: 13px;
    height: 13px;
  }

  /* ---------- 行程概覽 → 產品特色 ---------- */
  .overview__layout {
    display: block;
  }

  .overview__image {
    display: none;
  }

  .overview__features {
    gap: 15px;
  }

  .feature-card__title {
    gap: 7px;
    margin-bottom: 8px;
    padding-bottom: 7px;
    border-bottom: 1px solid #f1f3f5;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.5;
  }

  .feature-card__icon {
    width: 18px;
    height: 18px;
  }

  .feature-card__list {
    gap: 5px;
  }

  .feature-card__list li {
    padding-left: 16px;
    font-size: 13.5px;
    line-height: 1.7;
    color: #4f5a65;
  }

  .feature-card__list li::before {
    font-size: 11px;
  }

  /* ---------- 每日行程 ---------- */
  .itinerary .section-head {
    margin-bottom: 12px;
  }

  .m-ask {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 38px;
    margin: 0 0 16px;
    padding: 8px 10px;
    border: 1px solid #cfe4ff;
    border-radius: 20px;
    background: var(--m-blue-soft);
    color: var(--m-blue);
    font-size: 12px;
    line-height: 1.4;
    text-decoration: none;
  }

  .m-ask__icon {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 21px;
    height: 21px;
    border-radius: 50%;
    background: var(--m-blue);
    color: #fff;
    font-size: 13px;
  }

  .m-ask__text {
    min-width: 0;
    color: #245d9e;
    font-size: 12px;
  }

  .m-ask__cta {
    display: inline-flex;
    align-items: center;
    gap: 1px;
    margin-left: auto;
    color: var(--m-blue);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .m-ask__cta svg {
    width: 13px;
    height: 13px;
  }

  .day-detail {
    display: block;
    gap: 0;
  }

  /* 移動端改為單欄時間流，不佔用左側 Day 導覽欄 */
  .day-nav {
    display: none;
  }

  .day-panel + .day-panel {
    margin-top: 22px;
    padding-top: 20px;
    border-top: 1px solid var(--m-line);
  }

  .day-route {
    align-items: flex-start;
    gap: 6px;
    margin: 0 0 14px;
    padding: 0;
    background: transparent;
    border-radius: 0;
  }

  .day-route__badge {
    padding: 0;
    border-radius: 0;
    background: transparent;
    color: #1f2328;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.65;
  }

  .day-route__badge::after {
    content: '|';
    margin-left: 5px;
    color: #9ca3aa;
    font-weight: 400;
  }

  .day-route__text {
    font-size: 15px;
    font-weight: 500;
    line-height: 1.65;
    color: #1f2328;
    word-break: break-word;
  }

  .seg {
    margin-bottom: 16px;
  }

  .seg:last-child {
    margin-bottom: 0;
  }

  .seg__head {
    gap: 6px;
    margin-bottom: 5px;
  }

  .seg__icon {
    width: 16px;
    height: 16px;
    font-size: 15px;
    color: #3c4650;
  }

  .seg__period {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.5;
  }

  .seg__body {
    padding-left: 22px;
  }

  .seg__duration {
    gap: 4px;
    margin-bottom: 4px;
    font-size: 12.5px;
    line-height: 1.5;
    color: #8a9099;
  }

  .seg__duration svg {
    width: 13px;
    height: 13px;
  }

  .seg__text {
    font-size: 14px;
    line-height: 1.65;
    color: #4a545c;
  }

  .seg__name {
    align-items: center;
    gap: 6px 8px;
    margin: 0 0 8px;
    font-size: 14.5px;
    line-height: 1.5;
    font-weight: 600;
  }

  .seg__ticket {
    font-size: 12px;
    color: #8a9099;
  }

  .seg__score {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--m-blue);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.5;
  }

  .seg__type {
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 11px;
  }

  .seg__hearts {
    font-size: 11px;
    letter-spacing: 0;
    color: #f59e0b;
  }

  /* 行程圖片：多圖可橫滑、單圖維持大圖比例 */
  .seg__images {
    display: flex;
    gap: 8px;
    margin: 8px 0 10px;
    padding-bottom: 2px;
    overflow-x: auto;
    scrollbar-width: none;
    scroll-snap-type: x proximity;
  }

  .seg__images::-webkit-scrollbar,
  .review__images::-webkit-scrollbar {
    display: none;
  }

  .seg__figure {
    flex: 0 0 78%;
    min-width: 0;
    margin: 0;
    aspect-ratio: 16 / 10;
    border-radius: 6px;
    scroll-snap-align: start;
  }

  .seg__images--single {
    display: block;
    overflow: visible;
  }

  .seg__images--single .seg__figure {
    width: 100%;
    flex: none;
    aspect-ratio: 16 / 10;
  }

  .seg__figure figcaption {
    padding: 5px 8px;
    font-size: 11.5px;
    font-weight: 500;
  }

  .seg__desc {
    font-size: 13px;
    line-height: 1.7;
    color: #7a838c;
  }

  .day-card__note {
    margin-top: 13px;
    padding: 8px 10px;
    border-radius: 6px;
    font-size: 12.5px;
    line-height: 1.65;
  }

  /* 無分段資料的產品：沿用時間軸手風琴，但壓縮為移動端密度 */
  .timeline__item {
    grid-template-columns: 40px minmax(0, 1fr);
    padding-bottom: 14px;
  }

  .timeline__item:not(:last-child)::before {
    top: 38px;
    left: 20px;
  }

  .timeline__marker {
    gap: 5px;
    padding-top: 10px;
  }

  .timeline__num {
    font-size: 10px;
  }

  .timeline__dot {
    width: 10px;
    height: 10px;
    border-width: 2px;
  }

  .day-card {
    border-radius: 8px;
  }

  .day-card__head {
    gap: 10px;
  }

  .day-card__thumb {
    width: 86px;
    height: 80px;
  }

  .day-card__intro {
    padding: 10px 0;
  }

  .day-card__no {
    font-size: 11px;
  }

  .day-card__title {
    margin: 2px 0 4px;
    font-size: 14px;
    line-height: 1.4;
  }

  .day-card__route {
    align-items: flex-start;
    gap: 4px;
    font-size: 11.5px;
    line-height: 1.45;
  }

  .day-card__pin {
    margin-top: 2px;
    font-size: 12px;
  }

  .day-card__toggle {
    margin: 0 8px;
    font-size: 16px;
  }

  .day-card__body {
    padding: 0 12px 12px;
  }

  .day-card__route-en {
    padding: 10px 0 6px;
    font-size: 12px;
  }

  .day-card__content {
    font-size: 13.5px;
    line-height: 1.75;
  }

  .day-card__facts {
    gap: 10px;
    margin-top: 10px;
    padding-top: 10px;
  }

  .fact__title {
    margin-bottom: 4px;
    font-size: 13px;
  }

  .fact p {
    font-size: 12.5px;
    line-height: 1.65;
  }

  /* ---------- 費用說明：兩張可展開卡片 ---------- */
  .inclusion__grid {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .inclusion__col {
    padding: 0;
    border: 1px solid #e9edf1;
    border-radius: 8px;
    background: #fff;
    overflow: hidden;
  }

  .inclusion__title {
    display: block;
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.5;
  }

  .inclusion__toggle {
    display: flex;
    width: 100%;
    min-height: 44px;
    padding: 10px 12px;
    gap: 7px;
    cursor: pointer;
  }

  .inclusion__toggle > svg:first-child {
    flex-shrink: 0;
    width: 17px;
    height: 17px;
  }

  .inclusion__count {
    display: inline;
    margin-left: auto;
    font-size: 12px;
    font-weight: 400;
    color: #8a9099;
  }

  .inclusion__chevron {
    display: inline;
    width: 16px;
    height: 16px;
    color: #8a9099;
    transition: transform 0.2s ease;
  }

  .inclusion__col.is-open .inclusion__chevron {
    transform: rotate(180deg);
  }

  .inclusion__list {
    display: none;
    gap: 7px;
    padding: 0 12px 12px 32px;
  }

  .inclusion__col.is-open .inclusion__list {
    display: flex;
  }

  .inclusion__list li {
    padding-left: 14px;
    font-size: 13px;
    line-height: 1.65;
    color: #4f5a65;
  }

  .inclusion__list li::before {
    top: 0.65em;
    left: 1px;
    width: 5px;
    height: 5px;
  }

  /* ---------- 預訂須知：預設收起，避免超長法條淹沒行動端 ---------- */
  .m-notes-toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 12px 0;
    border: 0;
    border-top: 1px solid var(--m-line);
    border-bottom: 1px solid var(--m-line);
    background: #fff;
    color: #1f2328;
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
  }

  .m-notes-toggle__label {
    flex: 1;
  }

  .m-notes-toggle__hint {
    font-size: 12px;
    color: #8a9099;
  }

  .m-notes-toggle svg {
    width: 16px;
    height: 16px;
    color: #8a9099;
    transition: transform 0.2s ease;
  }

  .m-notes-toggle[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }

  .notes__body {
    display: none;
    padding-top: 12px;
  }

  .notes__body.is-open {
    display: block;
  }

  .notes__list {
    gap: 7px;
    margin-bottom: 12px;
  }

  .notes__list li {
    padding-left: 14px;
    font-size: 13px;
    line-height: 1.7;
    color: #4f5a65;
  }

  .notes__list li::before {
    left: 1px;
  }

  .notes__facts {
    grid-template-columns: minmax(0, 1fr);
    gap: 9px;
    padding: 12px;
    border-color: var(--m-line);
    border-radius: 8px;
    background: #f7f9fb;
  }

  .notes__facts div {
    gap: 2px;
    font-size: 12px;
  }

  .notes__facts strong {
    font-size: 12.5px;
    line-height: 1.55;
  }

  /* ---------- 評價：摘要精簡，單筆評價去噪 ---------- */
  .reviews__summary {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 8px 12px;
    margin-bottom: 12px;
    padding: 12px;
    border: 1px solid var(--m-line);
    border-radius: 8px;
    background: #f9fbfc;
  }

  .reviews__overall {
    display: flex;
    flex-direction: column;
    gap: 0;
    padding: 0;
    border: 0;
  }

  .reviews__score strong {
    font-size: 30px;
    line-height: 1;
  }

  .reviews__score span {
    font-size: 11px;
    color: #8a9099;
  }

  .reviews__overall-count {
    margin-top: 2px;
    font-size: 11px;
    color: #8a9099;
  }

  .reviews__good {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    font-size: 11.5px;
    color: #8a9099;
  }

  .reviews__good svg {
    width: 16px;
    height: 16px;
    color: #f59e0b;
  }

  .reviews__good strong {
    font-size: 13px;
  }

  .reviews__good span {
    font-size: 11px;
  }

  .reviews__bars {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px 6px;
    width: 100%;
    margin-left: 0;
    padding-top: 9px;
    border-top: 1px solid var(--m-line);
  }

  .reviews__bar {
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 4px;
    padding: 2px 5px;
    border-radius: 4px;
    background: #fff;
  }

  .reviews__bar-score {
    font-size: 12px;
    font-weight: 600;
  }

  .reviews__bar-label {
    font-size: 11px;
  }

  .reviews__list {
    gap: 10px;
  }

  .review {
    display: block;
    padding: 12px;
    border-color: var(--m-line);
    border-radius: 8px;
  }

  .review__side {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px 7px;
    margin-bottom: 8px;
  }

  .review__avatar {
    width: 28px;
    height: 28px;
    margin-bottom: 0;
    font-size: 14px;
    background: #eef4fb;
    color: #7b91aa;
  }

  .review__name {
    font-size: 12.5px;
  }

  .review__tag,
  .review__code {
    font-size: 11px;
  }

  .review__tag {
    padding: 1px 5px;
    border-radius: 3px;
    background: #eaf3fd;
    color: #2b7fd4;
  }

  .review__tag svg {
    width: 11px;
    height: 11px;
  }

  .review__code {
    margin-left: auto;
  }

  .review__head {
    gap: 5px 8px;
    margin-bottom: 6px;
  }

  .review__score {
    font-size: 14px;
    color: var(--m-blue);
  }

  .review__badge {
    padding: 1px 5px;
    font-size: 10.5px;
  }

  .review__sub {
    display: none;
  }

  .review__date {
    width: 100%;
    margin-left: 0;
    font-size: 11px;
    color: #9aa1a8;
  }

  .review__text {
    font-size: 13.5px;
    line-height: 1.7;
  }

  .review__images {
    flex-wrap: nowrap;
    gap: 6px;
    margin-top: 9px;
    padding-bottom: 2px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .review__images img {
    flex: 0 0 88px;
    width: 88px;
    height: 64px;
    border-radius: 5px;
  }

  /* ---------- 推薦：單行橫向滑動列表 ---------- */
  .related__grid {
    display: flex;
    gap: 8px;
    margin: 0 -16px;
    padding: 0 16px 2px;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 16px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .related__grid::-webkit-scrollbar {
    display: none;
  }

  .related :deep(.short-card) {
    flex: 0 0 47%;
    scroll-snap-align: start;
    border-color: var(--m-line);
    border-radius: 6px;
    box-shadow: none;
  }

  .related :deep(.short-card:hover) {
    transform: none;
    box-shadow: none;
  }

  .related :deep(.short-card__body) {
    padding: 8px 8px 9px;
  }

  .related :deep(.short-card__schedule) {
    margin-bottom: 3px;
    font-size: 10.5px;
    line-height: 1.4;
  }

  .related :deep(.short-card__title) {
    margin-bottom: 7px;
    font-size: 12px;
    line-height: 1.45;
    line-clamp: 2;
    -webkit-line-clamp: 2;
  }

  .related :deep(.short-card__meta) {
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 3px 4px;
    padding-top: 6px;
  }

  .related :deep(.short-card__code) {
    font-size: 10px;
  }

  .related :deep(.short-card__price) {
    font-size: 12px;
  }

  /* ---------- 常見問題：預設收起 ---------- */
  .m-faq {
    margin: 0;
    background: #fff;
  }

  .m-faq__toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 15px 16px;
    border: 0;
    background: #fff;
    color: #1f2328;
    font: inherit;
    font-size: 15px;
    font-weight: 700;
    text-align: left;
    cursor: pointer;
  }

  .m-faq__label {
    flex: 1;
  }

  .m-faq__hint {
    font-size: 12px;
    font-weight: 400;
    color: #8a9099;
  }

  .m-faq__toggle > svg {
    width: 17px;
    height: 17px;
    color: #8a9099;
    transition: transform 0.2s ease;
  }

  .m-faq__toggle[aria-expanded='true'] > svg {
    transform: rotate(180deg);
  }

  .tour-faq {
    display: none;
    margin: 0;
  }

  .tour-faq.is-open {
    display: block;
  }

  .tour-faq.is-open {
    padding-bottom: 12px;
  }

  .tour-faq :deep(.container) {
    padding: 0 12px 4px;
  }

  .tour-faq :deep(.faq-section__title) {
    display: none;
  }

  .tour-faq :deep(.faq-section__list) {
    max-width: none;
    margin: 0;
    padding: 0 4px 4px 12px;
    border-top: 1px solid var(--m-line);
    border-radius: 0;
    background: transparent;
    box-shadow: none;
  }

  .tour-faq :deep(.faq-section__category) {
    padding: 13px 0 0;
    font-size: 14px;
    font-weight: 700;
  }

  .tour-faq :deep([data-slot='trigger']) {
    gap: 8px;
    min-height: 0;
    padding: 10px 0;
    border-radius: 0;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.55;
  }

  .tour-faq :deep([data-slot='label']) {
    font-size: 13px;
    line-height: 1.55;
  }

  .tour-faq :deep([data-slot='trailingIcon']) {
    width: 16px;
    height: 16px;
  }

  .tour-faq :deep([data-slot='content']) {
    font-size: 13px;
    line-height: 1.7;
  }

  .tour-faq :deep([data-slot='body']) {
    padding-bottom: 9px;
    font-size: 13px !important;
    line-height: 1.7 !important;
    color: #4f5a65;
  }

  /* ---------- 底部日期／人數面板 ---------- */
  .booking-drawer {
    position: fixed;
    inset: 0;
    z-index: 2000;
    display: block;
    visibility: hidden;
    pointer-events: none;
  }

  .booking-drawer.is-open {
    visibility: visible;
    pointer-events: auto;
  }

  .booking-drawer__backdrop {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: rgba(15, 23, 42, 0.5);
    opacity: 0;
    cursor: pointer;
    transition: opacity 0.25s ease;
  }

  .booking-drawer.is-open .booking-drawer__backdrop {
    opacity: 1;
  }

  .booking-drawer__panel {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    max-height: 90vh;
    max-height: 90dvh;
    background: #fff;
    border-radius: 18px 18px 0 0;
    box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.18);
    overflow: hidden;
    transform: translateY(104%);
    transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1);
    will-change: transform;
  }

  .booking-drawer.is-open .booking-drawer__panel {
    transform: translateY(0);
  }

  .booking-drawer__head {
    position: relative;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    height: 54px;
    padding: 0 44px;
    border-bottom: 1px solid var(--m-line);
  }

  .booking-drawer__grabber {
    position: absolute;
    top: 6px;
    left: 50%;
    display: block;
    width: 36px;
    height: 4px;
    border-radius: 2px;
    background: #dfe3e8;
    transform: translateX(-50%);
  }

  .booking-drawer__title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    color: #1f2328;
    text-align: center;
  }

  .booking-drawer__close {
    position: absolute;
    top: 50%;
    left: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: #4a545c;
    font-size: 22px;
    transform: translateY(-50%);
    cursor: pointer;
  }

  .booking-drawer__scroll {
    display: block;
    flex: 1 1 auto;
    min-height: 0;
    padding: 0 16px 12px;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  .booking-drawer__footer {
    display: block;
    flex-shrink: 0;
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
    border-top: 1px solid var(--m-line);
    background: #fff;
    box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.06);
  }

  .booking-drawer__summary {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 2px 8px;
    font-size: 12px;
    color: #8a9099;
  }

  .booking-drawer__summary strong {
    font-size: 20px;
    font-weight: 800;
    line-height: 1.2;
    color: #e8622c;
  }

  .booking-drawer .booking__cta {
    height: 46px;
    border-radius: 6px;
    background: var(--m-blue);
    font-size: 15px;
    font-weight: 600;
  }

  .booking-drawer .booking__cta:hover {
    background: var(--m-blue-deep);
  }

  .booking-drawer .booking__cta svg {
    width: 18px;
    height: 18px;
  }

  /* 面板內日曆：沿用同一份選取狀態，但密度更高 */
  .booking-drawer .calendar {
    padding-top: 12px;
    border-top: 0;
  }

  .calendar__head {
    gap: 6px;
    margin-bottom: 10px;
  }

  .calendar__nav {
    width: 28px;
    height: 28px;
    border-radius: 50%;
  }

  .calendar__tabs {
    gap: 2px;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .calendar__tab {
    padding: 4px 12px;
    border-radius: 16px;
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
  }

  .calendar__tab.active {
    background: #eaf4ff;
    color: var(--m-blue);
    font-weight: 600;
  }

  .calendar__week {
    margin-bottom: 2px;
    font-size: 11px;
    color: #8a9099;
  }

  .calendar__days {
    gap: 2px;
  }

  .day-cell {
    min-height: 46px;
    padding: 3px 0 2px;
    border-radius: 5px;
    font-size: 11px;
    line-height: 1.15;
  }

  .day-cell__top {
    gap: 2px;
    height: 9px;
  }

  .day-cell__deal {
    padding: 0 2px;
    border-radius: 2px;
    font-size: 9px;
  }

  .day-cell__dot {
    width: 5px;
    height: 5px;
  }

  .day-cell__num {
    font-size: 13px;
    font-weight: 500;
  }

  .day-cell__price {
    font-size: 10px;
  }

  .day-cell.is-available {
    background: #f5f8fc;
  }

  .day-cell.is-available .day-cell__price {
    color: var(--m-orange);
    font-weight: 600;
  }

  .day-cell.is-selected {
    border-color: var(--m-blue);
    background: #eaf4ff;
  }

  .day-cell.is-selected .day-cell__num,
  .day-cell.is-selected .day-cell__price {
    color: var(--m-blue);
  }

  .calendar__legend {
    gap: 12px;
    margin-top: 8px;
    font-size: 11px;
  }

  .booking__panel {
    padding-top: 12px;
  }

  .booking__row {
    padding: 3px 0;
    font-size: 12px;
  }

  .booking__row strong {
    font-size: 12px;
    font-weight: 600;
  }

  .counter-row {
    align-items: center;
    padding: 8px 0;
    border-bottom: 1px solid #f4f6f8;
    font-size: 13.5px;
  }

  .counter {
    gap: 7px;
    border: 0;
    border-radius: 0;
    overflow: visible;
  }

  .counter button {
    width: 28px;
    height: 28px;
    border: 1px solid var(--m-blue);
    border-radius: 50%;
    background: #fff;
    color: var(--m-blue);
    font-size: 16px;
    line-height: 1;
  }

  .counter button:hover:not(:disabled) {
    background: #eaf4ff;
  }

  .counter button:disabled {
    border-color: #e2e6eb;
    background: #fff;
    color: #c4c9ce;
    opacity: 1;
  }

  .counter span {
    min-width: 22px;
    font-size: 14px;
    font-weight: 600;
  }

  /* 面板 footer 已有總額，內文不重複 */
  .booking__total {
    display: none;
  }

  /* ---------- 底部固定操作欄 ---------- */
  .m-actionbar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 1500;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 64px;
    padding: 8px 8px calc(8px + env(safe-area-inset-bottom));
    background: #fff;
    box-shadow: 0 -2px 10px rgba(15, 23, 42, 0.12);
  }

  .m-actionbar__icon {
    flex: 0 0 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    padding: 0;
    border: 0;
    background: transparent;
    color: #5c6670;
    font: inherit;
    font-size: 10.5px;
    line-height: 1.25;
    cursor: pointer;
  }

  .m-actionbar__icon svg {
    width: 20px;
    height: 20px;
    color: #222;
    stroke-width: 1.8;
  }

  .m-actionbar__icon.is-active {
    color: #ef4b3a;
  }

  .m-actionbar__icon.is-active svg {
    color: #ef4b3a;
    fill: currentColor;
  }

  .m-actionbar__chat {
    flex: 0 0 110px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 46px;
    padding: 0 8px;
    border: 1px solid #b8e6c5;
    border-radius: 5px;
    background: #e9f9ed;
    color: #0b9b4b;
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .m-actionbar__chat img {
    width: 20px;
    height: 20px;
    object-fit: contain;
  }

  .m-actionbar__book {
    flex: 1 1 0;
    min-width: 0;
    height: 46px;
    padding: 0 8px;
    border: 0;
    border-radius: 5px;
    background: var(--m-blue);
    color: #fff;
    font: inherit;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
  }

  .m-actionbar__book:active {
    background: var(--m-blue-deep);
  }
}
</style>
