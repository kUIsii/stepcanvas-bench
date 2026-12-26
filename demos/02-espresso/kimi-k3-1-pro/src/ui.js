export const PARTS={
  shell:{number:'02 / 09',title:'喷砂金属外壳',description:'独立折弯侧板保护内部精密结构。隐藏式内骨架承力，外壳仅负责包覆与散热；背部格栅形成自然对流。',material:'拉丝钢 / 喷砂铝板',process:'折弯 · 微珠喷砂'},
  top:{number:'03 / 09',title:'顶置温杯区',description:'利用锅炉余温预热杯壁，避免高温浓缩咖啡接触冷杯而迅速失温。三边镀铬护栏方便取杯，也保留开放的操作视野。',material:'拉丝不锈钢 / 陶瓷',process:'镜面抛边 · 冲孔格栅'},
  tank:{number:'04 / 09',title:'可视水箱 · 2.5 L',description:'独立抽取式水箱，侧壁带有容积刻度。双路硅胶管分别负责进水与回流；低水位维护无需拆除整机。',material:'高透共聚酯 / 水体',process:'吹塑成型 · 激光刻度'},
  group:{number:'01 / 09',title:'E61 热虹吸冲煮头',description:'热水持续流经冲煮头形成热虹吸循环，让萃取温度保持稳定。机械凸轮拨杆直接控制预浸与萃取水路。',material:'镀铬黄铜 / FKM 密封',process:'重力铸造 · 镜面镀铬'},
  portafilter:{number:'05 / 09',title:'双嘴胡桃木手柄',description:'双耳旋入式卡扣锁紧粉碗，双嘴将浓缩咖啡均匀分流。可拆卸金属滤碗与木质握柄兼顾专业手感与日常清洁。',material:'304 不锈钢 / 胡桃木',process:'精密旋压 · 木蜡油饰面'},
  tray:{number:'06 / 09',title:'抽拉式滴水盘',description:'冲孔格栅承托咖啡杯，飞溅与残液进入下方独立接水盒。沿机身导轨向前抽出，即可倾倒和清洗。',material:'拉丝不锈钢 / 食品级塑料',process:'微孔冲压 · 圆角卷边'},
  boilers:{number:'07 / 09',title:'独立双黄铜锅炉',description:'0.8 L 萃取锅炉与 1.7 L 蒸汽锅炉独立控温，制作浓缩咖啡与打发牛奶可以同时进行，互不干扰。',material:'脱氧黄铜 / 铜焊接口',process:'旋压封头 · TIG 焊接'},
  heating:{number:'08 / 09',title:'螺旋浸入式加热管',description:'螺旋加热体扩大与水的接触面积，配合 PID 算法细致调节功率。底部法兰可独立拆卸，便于检修与除垢。',material:'镍铬电热合金 / 铜',process:'螺旋绕制 · 钎焊密封'},
  pipes:{number:'08 / 09',title:'铜制液压回路',description:'萃取、蒸汽与热虹吸回路分开布置。弯管保留平滑弯曲半径，减少局部压损；六角接头提供可维护的密封连接。',material:'无缝紫铜 / 黄铜接头',process:'数控弯管 · 硬钎焊'},
  pump:{number:'09 / 09',title:'旋转叶片泵',description:'旋转泵提供平稳的 9 BAR 萃取压力，减振支座隔离电机与机架，降低运行噪音并延长使用寿命。',material:'铸铁电机 / 黄铜泵头',process:'动平衡校正 · 减振安装'},
  board:{number:'09 / 09',title:'PID 主控制单元',description:'独立采集两路锅炉温度，通过 PID 闭环控制加热。电气仓与水路分区布置，维护时可以单独抽出。',material:'阻燃 ABS / PCB',process:'灌封防护 · 分区布线'},
};
export function setupUI(animator,cameraDirector,onSkin,onPart){
  const $=id=>document.getElementById(id);
  const slider=$('explode-slider');
  let info=false;
  function explode(value){animator.setExplode(value/100);slider.value=value;syncExplode(value);setActiveView(value>0?'exploded':'');}
  function syncExplode(value){slider.style.setProperty('--range',`${value}%`);$('explode-value').textContent=Math.round(value);$('explode-caption').textContent=value<3?'完整装配':value>97?'工程拆解':'分离检视';$('explode-label').textContent=value>50?'一键复原':'一键拆解';}
  slider.addEventListener('input',()=>explode(Number(slider.value)));
  $('explode-btn').addEventListener('click',()=>{const isOpen=animator.toggleExplode();explode(isOpen?100:0);if(isOpen)cameraDirector.go('exploded');});
  $('brew-btn').addEventListener('click',()=>{const started=animator.startBrew();if(started){cameraDirector.go('group');}syncBrew();});
  $('steam-btn').addEventListener('click',()=>{animator.toggleSteam();$('steam-btn').classList.toggle('active',animator.steam);$('steam-state').textContent=animator.steam?'开启':'关闭';});
  document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
    const view=btn.dataset.view;if(view==='exploded')explode(100);cameraDirector.go(view);setActiveView(view);
  }));
  document.querySelectorAll('[data-skin]').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('[data-skin]').forEach(b=>b.classList.toggle('active',b===btn));
    const skin=btn.dataset.skin;onSkin(skin);
    const names={silver:['拉丝银 <span>×</span> 胡桃木','Brushed steel / Oiled walnut'],black:['哑光黑 <span>×</span> 黄铜','Microblasted steel / Satin brass'],cream:['奶油白 <span>×</span> 深橡木','Ivory enamel / Smoked oak']};
    $('finish-name').innerHTML=names[skin][0];$('finish-note').textContent=names[skin][1];
  }));
  $('info-btn').addEventListener('click',()=>{info=!info;$('info-btn').classList.toggle('active',info);if(info){onPart('boilers');}else hideCard();});
  $('close-card').addEventListener('click',()=>{info=false;$('info-btn').classList.remove('active');hideCard();});
  function setActiveView(view){document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));}
  function hideCard(){$('part-card').classList.remove('visible');}
  function syncBrew(){
    $('brew-btn').classList.toggle('brewing',animator.brewing);$('brew-label').textContent=animator.brewing?'停止萃取':'开始萃取';
    $('status-led').classList.toggle('brewing',animator.brewing);$('machine-status').textContent=animator.brewing?'EXTRACTING':'READY TO BREW';
  }
  let wasBrewing=false;
  window.addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT')return;
    const map={1:'overview',2:'group',3:'gauge',4:'exploded',5:'top'};
    if(map[e.key]){if(map[e.key]==='exploded')explode(100);cameraDirector.go(map[e.key]);setActiveView(map[e.key]);}
    if(e.key.toLowerCase()==='b')$('brew-btn').click();
  });
  return {
    explode,syncExplode,setActiveView,syncBrew,
    showPart(key){const data=PARTS[key];if(!data)return;$('part-number').textContent=data.number;$('part-title').textContent=data.title;$('part-description').textContent=data.description;$('part-material').textContent=data.material;$('part-process').textContent=data.process;$('part-card').classList.add('visible');},
    update(state){
      if(Math.abs(Number(slider.value)-state.explode*100)>.5)syncExplode(state.explode*100);
      $('pressure-readout').innerHTML=`${state.pressure.toFixed(1)} <small>bar</small>`;
      const secs=Math.min(30,Math.floor(state.time));$('brew-time').textContent=`00 : ${String(secs).padStart(2,'0')}`;
      $('brew-progress').style.width=`${Math.min(100,state.time/30*100)}%`;
      if(wasBrewing!==state.brewing){syncBrew();wasBrewing=state.brewing;}
    }
  };
}
