'use strict';
(async()=>{const {el}=Guide,app=document.getElementById('app');let data,images={},draft=false,filter='全部';const num=i=>String(i+1).padStart(2,'0'),link=(...p)=>'#'+p.filter(Boolean).map(x=>encodeURIComponent(x.id)).join('/');function a(t,h,c=''){const v=el('a',c,t);v.href=h;return v}function title(tag,t,sub){const v=el('section','page-title');v.append(el('p','eyebrow',tag),el('h1','',t));if(sub)v.append(el('p','muted',sub));return v}function missingImageInfo(m){const shots=m?.shots||[],total=shots.length,missing=shots.filter(x=>!Guide.photoPaths(x).length).length,source=scenePhotoSource(m),photos=new Set([...shots.flatMap(Guide.photoPaths),...(source?.shots||[]).flatMap(Guide.photoPaths)]).size;return {total,missing,photos,label:photos?'':'无参考图'}}
function photoSummary(info){return el('small','photo-summary',info.photos+' 张参考图')}
function missingImageMark(node,label){if(!label)return;node.style.color='#b42318';node.style.fontWeight='600';node.title=label;node.dataset.missingImages='true'}
function missingImageTag(label){const tag=el('span','',label);tag.style.cssText='color:#b42318;font-size:11px;font-weight:600;white-space:nowrap;background:#fff1f0;border-radius:4px;padding:2px 5px;';return tag}

function scenePhotoSource(m){return Guide.referencePhotoScene?.(data,m)}

// Continuous takes use one concise instruction; per-frame details remain in the lightbox.
// Individual reference groups act as reversible shooting checks; a multi-group task is complete only when every group is folded.
const foldedTasks=new Set(),foldedGroups=new Set();
function foldKey(shot,group=''){return (localStorage.getItem(ACTIVE_KEY)||DEFAULT_WEDDING)+':'+(renderedRole||'')+':'+shot.id+':'+group}
function setFold(set,key,on){if(on)set.add(key);else set.delete(key)}
function clearTaskFolds(shot){const prefix=foldKey(shot);foldedTasks.delete(prefix);for(const key of foldedGroups)if(key.startsWith(prefix))foldedGroups.delete(key)}
const compactReviewDirections={"shot-001\u0000大全景 · 航拍斜俯 · 入口置于画面下部 · 缓慢推进\u0000在允许航拍的区域交代婚礼入口、拱门与周边楼群，推进时保持建筑线条稳定。":"在允许航拍的区域交代入口、拱门与周边楼群，保持建筑线条稳定。","shot-002\u0000全景 · 正面平视 · 门面居中 · 缓慢推进\u0000从门外缓慢向入口推进，保留门头文字及两侧布置，避免行人突然遮挡。":"由门外向入口拍摄，保留门头文字及两侧布置，避免行人遮挡。","shot-003\u0000中远景 · 侧后方 · 灯笼作前景 · 缓慢横移\u0000借灯笼作前景侧移，拍下张贴和抚平喜字的连续动作，注意红色不过曝。":"拍下张贴、抚平喜字的连续动作，注意红色不过曝。","shot-006\u0000大特写 · 斜侧 · 局部截取 · 微推\u0000贴近镂空纹样微推，让背景透过剪纸形成层次，焦点留在图案上。":"贴近镂空纹样，让背景透过剪纸形成层次，焦点留在图案上。","shot-007\u0000特写 · 斜俯 · 喜字居中 · 微推\u0000轻抚平喜被，微推时对焦喜字刺绣与手部，保留抚平后的状态。":"轻抚平喜被，对焦喜字刺绣与手部，保留抚平后的状态。","shot-010\u0000特写 · 近水平侧前方 · 主杯居中偏左 · 微推\u0000微推杯盖和杯身纹样，避开高光反射，保留杯口轮廓。":"突出杯盖和杯身纹样，避开高光反射，保留杯口轮廓。","shot-011\u0000近景 · 斜俯 · 双杯斜向构图 · 小幅弧形绕拍\u0000双杯错落摆放，绕杯小幅移动，露出杯盖、托盘及前后关系。":"双杯错落摆放，露出杯盖、托盘及前后关系。","shot-013\u0000全景 · 正面略俯 · 中轴对称 · 缓慢推进\u0000桌面整理后从中轴缓推，兼顾供桌和后方布置，不裁切重要物件。":"整理桌面，兼顾供桌和后方布置，不裁切重要物件。","shot-015\u0000近景 · 斜俯 · 物件错落排列 · 小幅弧形绕拍\u0000红色用品分类错落摆放，小幅绕拍交代包装图案和物件层次。":"红色用品分类摆放，交代包装图案和物件层次。","shot-016\u0000全景 · 平视 · 纵深构图 · 缓慢推进\u0000从房间入口缓慢推进，交代客厅纵深及婚礼布置，避开杂物。":"从房间入口交代客厅及婚礼布置，避开杂物。","shot-017\u0000全景 · 正面平视 · 平衡对称 · 缓慢推进\u0000整理沙发、靠垫和花艺，沿中轴缓推，保持喜字与两侧布置完整。":"整理沙发、靠垫和花艺，保持喜字与两侧布置完整。","shot-018\u0000特写 · 斜俯 · 领结斜向居中 · 缓慢推进\u0000摆正领结，用深色配件围合主体，缓推突出领结纹理。":"摆正领结，用深色配件围合主体，突出领结纹理。","shot-019\u0000近景 · 斜俯 · 领结居中与前景层次 · 微推\u0000把西服铺平，摆好领结和配饰；\n微推时突出面料纹理，不遮住衣领。":"铺平西服，摆好领结和配饰；\n突出面料纹理，不遮住衣领。","shot-022\u0000中景至近景 · 侧前方 · 衣摆遮挡 · 推进\u0000“把西服甩起来，顺势穿上，让衣摆自然掠过镜头。”镜头顺势推进，完整保留遮挡过程。":"“把西服甩起来，顺势穿上，让衣摆自然掠过镜头。”完整保留遮挡过程。","shot-025\u0000特写 · 正面略仰 · 领口居中 · 缓慢推进\u0000“双手轻拉翻领，整理好再松手。”缓推时对准衣领和双手。":"“双手轻拉翻领，整理好再松手。”对准衣领和双手。","shot-026\u0000中近景 · 侧前方 · 手与领带居中 · 微推\u0000“低头打领带，动作放慢一点。”微推保留双手操作和领带变化。":"“低头打领带，动作放慢一点。”保留双手操作和领带变化。","shot-028\u0000特写 · 越肩斜俯 · 表盘居中 · 微推\u0000“抬手看表，轻轻调整表带。”微推至表盘，留住调整后的停顿。":"“抬手看表，轻轻调整表带。”留住调整后的停顿。","shot-029\u0000中近景 · 越肩 · 镜中人物偏右 · 缓慢推进\u0000“看着镜子，把领口整理好。”推进时保持镜中人物清晰，避开摄影器材入镜。":"“看着镜子，把领口整理好。”保持镜中人物清晰，避开摄影器材入镜。","shot-031\u0000特写 · 背面低机位 · 纵深居中 · 跟拍\u0000沿人物行进方向低机位跟拍，保留步伐和衣摆变化，提前确认通道。":"沿人物行进方向拍摄，保留步伐和衣摆变化，提前确认通道。","shot-034\u0000特写 · 侧前方 · 腰带居中 · 微推\u0000“慢慢扣紧腰带，再轻轻拉正。”微推记录扣合与整理完成的过程。":"“慢慢扣紧腰带，再轻轻拉正。”记录扣合与整理完成的过程。","shot-035\u0000近景 · 背面 · 手与帽饰居中 · 缓慢推进\u0000“抬手扶正帽子，停一下。”推进时保留手部和帽饰，不切断动作。":"“抬手扶正帽子，停一下。”保留手部和帽饰，不切断动作。","shot-036\u0000特写 · 斜俯 · 手与系带居中 · 微推\u0000“慢慢拉开系带，再把系带系好。”微推对准双手和系带，保留起落幅之间的完整动作。":"“慢慢拉开系带，再把系带系好。”保留起落幅之间的完整动作。","shot-038\u0000近景 · 侧后方 · 肩部与衣料占画面 · 微推\u0000“把肩部衣料拉平，整理好衣领。”微推突出手部与面料纹理。":"“把肩部衣料拉平，整理好衣领。”突出手部与面料纹理。","shot-039\u0000中近景至中景 · 背面转侧面 · 人物居中 · 绕拍\u0000“先背对镜头，听到提示再回头。”镜头小幅绕至侧面，保持人物在画面中心。":"“先背对镜头，听到提示再回头。”小幅移动，保留转身过程。","shot-041\u0000中远景 · 侧后方 · 人物与园林平衡 · 小幅弧形绕拍\u0000“身体侧过去，慢慢抬头看远处。”小幅绕拍时兼顾人物和园林环境。":"“身体侧过去，慢慢抬头看远处。”兼顾人物与园林环境。","shot-044\u0000中景 · 正面 · 人物居中、喜字入画 · 缓慢推进\u0000“拉一下衣领，再抬头看前方。”缓推时保留人物与喜字关系。":"“拉一下衣领，再抬头看前方。”保留人物与喜字的关系。","shot-046\u0000特写 · 侧前方 · 手与衣摆居中 · 微推\u0000“手慢慢插进口袋，停一下。”微推保留指尖、衣摆和插袋完成的状态。":"“手慢慢插进口袋，停一下。”保留指尖、衣摆和插袋完成的状态。","shot-047\u0000中近景 · 侧前方 · 窗侧光、人物偏左 · 缓慢推进\u0000“看向窗外，轻轻扶正领结。”利用窗侧光推进，避免正面光压平轮廓。":"“看向窗外，轻轻扶正领结。”避免正面光压平轮廓。","shot-048\u0000中景至中近景 · 侧前方 · 人物与窗花并置 · 缓慢推进\u0000“先整理袖口，再扶领带，最后抬头看我。”跟随动作缓推，保留窗花和人物关系。":"“先整理袖口，再扶领带，最后抬头看我。”跟随动作，保留窗花和人物关系。","shot-050\u0000中景 · 侧前方 · 人物与镜像并置 · 缓慢横移\u0000“靠近镜子，低头看向一侧。”小幅横移呈现人物与镜像，避开摄影师倒影。":"“靠近镜子，低头看向一侧。”避开摄影师倒影。","shot-051\u0000中景 · 侧前方 · 人物偏右、喜字衬景 · 缓慢推进\u0000“双手插袋，身体侧一点，看远处。”缓推时保留喜字，不让背景图案切过头部。":"“双手插袋，身体侧一点，看远处。”不让背景图案切过头部。","shot-052\u0000特写 · 贴地侧面 · 家具虚化前景 · 低机位侧向跟拍\u0000保持低机位沿脚步方向侧向跟拍，步伐完整入画，避免摄影师倒退绊倒。":"沿脚步方向拍摄，步伐完整入画，避免摄影师倒退绊倒。","shot-054\u0000特写 · 侧前方 · 手表与双手居中 · 微推\u0000“双手轻轻交握，放松一点。”微推对准手部，保留自然的小动作。":"“双手轻轻交握，放松一点。”保留自然的小动作。","shot-055\u0000近景 · 斜俯 · 面部偏右、窗景虚化 · 缓慢推进\u0000让新郎安静等待，不要求表演情绪；\n缓推捕捉低头、抬眼等真实变化。":"让新郎安静等待，不要求表演情绪；\n捕捉低头、抬眼等真实变化。","shot-056\u0000全景 · 侧前方 · 人物偏右、窗景留白 · 小幅弧形绕拍\u0000“坐在窗边，双手交握，看向窗外。”小幅绕拍保留窗景和人物轮廓。":"“坐在窗边，双手交握，看向窗外。”保留人物轮廓。","shot-059\u0000中远景 · 正面 · 多人围坐、桌面作前景 · 缓慢推进\u0000请家人一起翻相册，聊照片背后的故事；\n缓推保留翻页、对视和笑容。":"请家人一起翻相册，聊照片背后的故事；\n保留翻页、对视和笑容。","shot-060\u0000特写 · 斜俯 · 相册充满画面 · 微推\u0000“慢慢翻页，指给我看最有意义的照片。”微推对准照片和手指，不遮挡画面内容。":"“慢慢翻页，指给我看最有意义的照片。”对准照片和手指，不遮挡画面内容。","shot-063\u0000全景 · 正面略仰 · 新郎居中、顶部留白 · 固定\u0000“数到三，一起把红包向上抛。”提前留足头顶空间，从准备到红包落下完整记录。":"“数到三，一起把红包向上抛。”从准备到红包落下完整记录。","shot-065\u0000中近景 · 正面 · 人物居中 · 微推\u0000“亮出红包，换一个自然表情。”逐人拍摄，微推时同时保留红包和面部。":"“亮出红包，换一个自然表情。”逐人拍摄，同时保留红包和面部。","shot-066\u0000中近景 · 正面 · 人物居中、红包靠前 · 缓慢推进\u0000“把红包展开举起来，看镜头。”缓推至新郎和红包，避免红包挡脸。":"“把红包展开举起来，看镜头。”避免红包挡脸。","shot-068\u0000全景 · 正面 · 新郎居中、伴郎分列 · 小幅弧形绕拍\u0000“先站好，再一起做夸张手势。”小幅绕拍保持新郎为中心，避免两侧伴郎出画。":"“先站好，再一起做夸张手势。”避免两侧伴郎出画。","shot-070\u0000中近景 · 正面 · 人物紧凑排列 · 缓慢推进\u0000“靠近一点，一起比手势，大声笑。”缓推保留每个人的表情，避免边缘人物被裁掉。":"“靠近一点，一起比手势，大声笑。”保留每个人的表情，避免边缘人物被裁掉。","shot-072\u0000中近景 · 正面略仰 · 折扇围合主体 · 推进\u0000“扶住墨镜，慢慢抬头看镜头。”顺势推进，利用折扇形成前景但不遮脸。":"“扶住墨镜，慢慢抬头看镜头。”注意折扇不要遮脸。","shot-074\u0000全景 · 正面 · 新郎居中、伴郎围合 · 缓慢横移\u0000新郎坐稳，伴郎围在身边，扇面朝镜头；\n横移保留群体层次。":"新郎坐稳，伴郎围在身边，扇面朝镜头；\n保留群体层次。","shot-076\u0000中景 · 正面 · 扇面围合、人物居中 · 缓慢推进\u0000“伴郎把扇子围过来，新郎保持酷一点。”推进时让扇面逐步形成围合，留出面部。":"“伴郎把扇子围过来，新郎保持酷一点。”留出面部，记录围合过程。","shot-078\u0000中景 · 侧前方略俯 · 双人互动 · 缓慢推进\u0000请伴郎自然帮新郎捶腿、聊天；\n缓推捕捉两人的互动和表情。":"请伴郎自然帮新郎捶腿、聊天；\n捕捉互动和表情。","shot-079\u0000中近景 · 斜俯 · 新郎居中、伴郎围合 · 缓慢横移\u0000“帮新郎揉揉肩，边聊边笑。”小幅横移保留新郎与伴郎的关系。":"“帮新郎揉揉肩，边聊边笑。”保留自然互动。","shot-081\u0000特写 · 侧后方 · 手和衣料为主体 · 微推\u0000“帮他把西服袖子穿好，动作放慢。”微推对准手和衣料，保留穿入后的动作。":"“帮他把西服袖子穿好，动作放慢。”保留穿入后的动作。","shot-082\u0000特写 · 侧前方 · 双手与领口居中 · 缓慢推进\u0000“把领口整理平整，再松开手。”推进时留出双手活动范围，避免手部出画。":"“把领口整理平整，再松开手。”留出双手活动范围，避免手部出画。","shot-083\u0000中景 · 正面 · 新郎居中、伴郎分列 · 小幅弧形绕拍\u0000“站好，双手抱胸，再转头看镜头。”小幅绕拍保留新郎及伴郎整体造型。":"“站好，双手抱胸，再转头看镜头。”保留新郎及伴郎整体造型。","shot-087\u0000特写 · 斜俯 · 红包铺满画面 · 轻微俯拍旋转\u0000缓慢翻动红包，露出金色图案；\n小幅俯拍旋转，保持构图稳定，不做大角度翻转。":"缓慢翻动红包，露出金色图案；\n保持构图稳定，不做大角度翻转。","shot-090\u0000中景至中近景 · 侧前方 · 伴郎作前景 · 推进\u0000“跟着伴郎往前走，再转头看镜头。”推进时利用伴郎作前景，不挡新郎回头。":"“跟着伴郎往前走，再转头看镜头。”注意前景不要挡住新郎回头。","shot-092\u0000中近景 · 侧前方 · 多人手部与表情 · 缓慢横移\u0000记录亲友互相佩戴胸花的完整动作，横移兼顾手部和笑容。":"完整记录亲友互相佩戴胸花的动作，兼顾手部和笑容。","shot-093\u0000特写 · 侧前方 · 领结与双手居中 · 微推\u0000“帮儿子把领结摆正，慢慢来。”微推记录手与领结，不要求母亲重复真实情绪。":"“帮儿子把领结摆正，慢慢来。”不要求母亲重复真实情绪。","shot-094\u0000中景至中近景 · 侧面转侧前方 · 三人关系、喜字作背景 · 横移\u0000请父母自然帮新郎整理衣襟和肩部，横移保留三人关系及互动表情。":"请父母自然帮新郎整理衣襟和肩部，保留互动表情。","shot-097\u0000中景 · 正面 · 双人居中、喜字背景 · 缓慢推进\u0000“靠近一点，一起比个耶，看镜头。”推进幅度小，保持母子脸部完整。":"“靠近一点，一起比个耶，看镜头。”推进幅度宜小，保持母子脸部完整。","shot-103\u0000特写 · 侧面 · 门把手与反光 · 轻微上摇\u0000车辆停稳后拍手握门把手，随开门动作轻微上摇，保持把手与车门关系。":"车辆停稳后拍手握门把手，随开门动作取景，保持把手与车门关系。","shot-104\u0000全景 · 侧面 · 新郎与伴郎对置 · 缓慢推进\u0000伴郎列队迎接新郎，记录下车后的自然招呼；\n缓推时不占据车门通道。":"伴郎列队迎接新郎，记录下车后的自然招呼；\n不占据车门通道。","shot-110\u0000中近景 · 车外低机位 · 车窗框景 · 缓慢推进\u0000车辆停稳后从车窗外缓推，保留人物侧脸，调整角度避开过强反光。":"车辆停稳后从车窗外拍摄，保留人物侧脸，调整角度避开过强反光。","shot-114\u0000近景 · 斜俯转侧前方 · 花饰与车标同框 · 横移\u0000整理花饰，沿车头横移呈现花饰与车标关系，控制车漆反光。":"整理花饰，沿车头取景，控制车漆反光。","shot-116\u0000特写 · 斜侧 · 标志居中、轮辐放射 · 微推\u0000车辆停稳后对准轮毂中心微推，保持标志清晰，起落幅的变化不宜过大。":"车辆停稳后拍摄，保持标志清晰，起落幅变化不宜过大。","shot-119\u0000特写 · 低角度斜侧 · 标志居中 · 缓慢推进\u0000车辆停稳后缓推车头徽标，利用车漆倒影，但不让反光盖住标志。":"车辆停稳后拍摄，利用车漆倒影，但不让反光盖住标志。","shot-122\u0000近景 · 正面 · 对称构图 · 缓慢推进\u0000沿车头中轴缓推，保留红色花饰完整轮廓，注意高光不过曝。":"沿车头中轴拍摄，保留红色花饰完整轮廓，注意高光不过曝。","shot-123\u0000中全景 · 正面 · 新郎居中 · 后退跟拍\u0000新郎持花领队，伴郎自然跟随；\n保持安全距离后退跟拍，提前确认通道。":"新郎持花领队，伴郎自然跟随；\n保持安全距离，提前确认通道。","shot-125\u0000全景 · 正面 · 横向群像 · 小幅弧形绕拍\u0000“大家看镜头，一起举手欢呼。”小幅绕拍兼顾整组人物，保留欢呼原声。":"“大家看镜头，一起举手欢呼。”兼顾整组人物，保留欢呼原声。","shot-131\u0000特写 · 俯拍 · 鞋尖与花饰对称 · 缓慢移动\u0000婚鞋、花饰及戒指盒摆放整齐，从俯拍角度缓移交代材质和排列关系。":"婚鞋、花饰及戒指盒摆放整齐，交代材质和排列关系。","shot-134\u0000近景 · 斜俯 · 前后层次 · 缓慢移动\u0000按衣架、婚鞋和配饰分层陈列，缓移呈现前后关系。":"按衣架、婚鞋和配饰分层陈列。","shot-136\u0000特写 · 斜俯 · 双戒居中 · 缓慢推进\u0000将双戒并排放在红色婚书上，缓推突出戒面及纹理，避免强反光。":"双戒并排放在红色婚书上，突出戒面及纹理，避免强反光。","shot-137\u0000近景 · 侧面 · 逆光柔焦 · 缓慢推进\u0000“靠近窗边，低头轻抱婚书。”缓推时保留侧脸和婚书，逆光下确保面部曝光。":"“靠近窗边，低头轻抱婚书。”保留侧脸和婚书，逆光下确保面部曝光。","shot-140\u0000中景 · 斜侧 · 人物居右 · 缓慢推进\u0000化妆师继续工作，新娘自然挥手微笑；\n缓推不干扰妆造。":"化妆师继续工作，新娘自然挥手微笑；\n不干扰妆造。","shot-141\u0000近景 · 侧前方 · 面部与手部 · 微推\u0000记录补唇妆的完整动作，微推留住手部与唇部细节，不要求新娘在操作中做表情。":"记录补唇妆的完整动作，留住手部与唇部细节，不要求新娘在操作中做表情。","shot-142\u0000中景 · 镜面正视 · 双人层次 · 缓慢横移\u0000伴娘靠近新娘一起看手机，借镜面横移呈现两人互动，避开摄影器材倒影。":"伴娘靠近新娘一起看手机，呈现两人互动，避开摄影器材倒影。","shot-143\u0000近景 · 越肩镜面 · 前景虚化 · 缓慢推进\u0000记录对镜涂口红的过程，缓推保持镜中面部清晰，避免挡住化妆师。":"记录对镜涂口红的过程，保持镜中面部清晰，避免挡住化妆师。","shot-144\u0000特写 · 平视 · 眼睛居中 · 微推\u0000保持妆造原有节奏，微推眼妆细节；\n不让新娘在靠近眼部操作时刻意转眼。":"保持妆造原有节奏，不让新娘在靠近眼部操作时刻意转眼。","shot-145\u0000近景 · 镜面正视 · 前景手部虚化 · 缓慢横移\u0000将耳饰贴近耳垂试戴，沿镜面小幅横移，兼顾镜像与手部。":"将耳饰贴近耳垂试戴，兼顾镜像与手部。","shot-147\u0000近景 · 侧面 · 耳饰与侧脸 · 微推\u0000“轻扶耳饰，稍微转头。”微推对准耳饰和侧脸，不让手遮住饰品。":"“轻扶耳饰，稍微转头。”不让手遮住饰品。","shot-148\u0000中近景 · 正面 · 人物居中 · 缓慢推进\u0000“看镜头微笑，比一个耶。”缓推保持面部和手势完整。":"“看镜头微笑，比一个耶。”保持面部和手势完整。","shot-149\u0000中景 · 斜侧 · 倾斜构图 · 小幅弧形绕拍\u0000“看镜头，单手自然挥动。”小幅绕拍，避免倾斜构图和旋转幅度叠加过大。":"“看镜头，单手自然挥动。”避免倾斜构图和旋转幅度叠加过大。","shot-150\u0000中全景 · 正面 · 倾斜构图 · 小幅弧形绕拍\u0000“双手挥一挥，放松微笑。”小幅绕拍保留双手活动范围，不切掉手部。":"“双手挥一挥，放松微笑。”保留双手活动范围，不切掉手部。","shot-151\u0000中景 · 侧面 · 人物与窗花并列 · 缓慢移动\u0000“手轻扶窗框，看向窗外。”利用窗侧自然光缓移，保留窗花和面部轮廓。":"“手轻扶窗框，看向窗外。”利用窗侧自然光，保留窗花和面部轮廓。","shot-155\u0000特写 · 低角度侧面 · 裙摆与绿植 · 跟拍\u0000“慢慢迈步，让裙摆自然摆动。”低机位侧向跟拍，保留裙摆与脚步，注意通道。":"“慢慢迈步，让裙摆自然摆动。”保留裙摆与脚步，注意通道。","shot-156\u0000中景 · 侧后方 · 人物居右 · 缓慢移动\u0000“拿好饰物，缓步向前，再轻轻回头。”缓移跟随侧背影，保持人物轮廓完整。":"“拿好饰物，缓步向前，再轻轻回头。”跟随侧背影，保持人物轮廓完整。","shot-157\u0000中近景 · 斜侧俯拍 · 灯具前景 · 缓慢横移\u0000请新娘坐在沙发上阅读誓言卡；\n借灯具作前景横移，不打断阅读节奏。":"请新娘坐在沙发上阅读誓言卡；\n不打断阅读节奏。","shot-158\u0000中景 · 侧前方 · 人物与灯具平衡 · 缓慢推进\u0000“把誓言卡轻抱在胸前，看向窗外。”缓推捕捉人物神态，保留卡片。":"“把誓言卡轻抱在胸前，看向窗外。”捕捉人物神态，保留卡片。","shot-159\u0000特写 · 斜侧 · 卡片居中 · 微推\u0000轻握展开的誓言卡，微推对焦手部及卡片，未经同意不特意展示私密誓词文字。":"轻握展开的誓言卡，对焦手部及卡片；\n未经同意不特意展示私密誓词文字。","shot-160\u0000中景 · 正面 · 中心式群像 · 缓慢推进\u0000伴娘围在新娘旁自然补妆、聊天；\n缓推兼顾新娘和两侧人物，不影响妆造。":"伴娘围在新娘旁自然补妆、聊天；\n兼顾两侧人物，不影响妆造。","shot-161\u0000中景 · 正面 · 新娘居中 · 小幅弧形绕拍\u0000“两侧伴娘靠近新娘，一起做俏皮动作。”小幅绕拍保持三人都在画面内。":"“两侧伴娘靠近新娘，一起做俏皮动作。”保持三人都在画面内。","shot-162\u0000中近景 · 正面 · 三人并列 · 缓慢推进\u0000新娘居中，三人自然展示手势；\n缓推留出手势与面部的空间。":"新娘居中，三人自然展示手势；\n留出手势与面部的空间。","shot-163\u0000中景 · 正面 · 双人对视 · 缓慢横移\u0000让姐妹面对面聊几句，横移捕捉对视和笑容，不要求刻意大笑。":"让姐妹面对面聊几句，捕捉对视和笑容，不要求刻意大笑。","shot-165\u0000中景 · 正面 · 新娘居中 · 缓慢横移\u0000“先并肩站好，再一起看向新娘说笑。”小幅横移记录从合影到互动的变化。":"“先并肩站好，再一起看向新娘说笑。”记录从合影到互动的变化。","shot-167\u0000中景 · 正面转斜侧 · 多人围合 · 缓慢移动\u0000一起举喜字，先看镜头，再互相说笑；\n缓移时保持道具及面部完整。":"一起举喜字，先看镜头，再互相说笑；\n保持道具及面部完整。","shot-169\u0000中全景 · 正面 · 新娘居中 · 缓慢推进\u0000新娘坐稳，伴娘举起气球、伸展手臂；\n缓推前留足气球与手部空间。":"新娘坐稳，伴娘举起气球、伸展手臂；\n提前留足气球与手部空间。","shot-170\u0000近景 · 侧面 · 脸部及手部 · 微推\u0000让造型师自然整理头饰，微推对准垂饰与手部，不干扰操作。":"让造型师自然整理头饰，对准垂饰与手部，不干扰操作。","shot-171\u0000中近景 · 镜面正视 · 门框前景 · 缓慢推进\u0000记录妆造完成时新娘看镜子微笑，推进避开器材倒影，保留造型师动作。":"记录妆造完成时新娘看镜子微笑，避开器材倒影，保留造型师动作。","shot-172\u0000中景 · 斜侧 · 门框前景 · 缓慢横移\u0000“坐在床边，团扇放胸前，先低头再抬眼。”借门框前景横移，保留扇面与神态。":"“坐在床边，团扇放胸前，先低头再抬眼。”保留扇面与神态。","shot-174\u0000中景至近景 · 侧后方 · 窗边逆光 · 缓慢推进\u0000“拿好团扇，面向窗边，再轻轻回眸。”缓推保留逆光轮廓，确保面部合焦。":"“拿好团扇，面向窗边，再轻轻回眸。”保留逆光轮廓，确保面部合焦。","shot-176\u0000特写 · 侧面 · 扇面前景 · 缓慢移动\u0000“团扇靠近胸前，缓缓抬头看向侧方。”缓移时利用扇面作前景，不遮住侧脸。":"“团扇靠近胸前，缓缓抬头看向侧方。”注意扇面不遮住侧脸。","shot-178\u0000特写 · 斜侧 · 手与刺绣居中 · 微推\u0000“手轻抚胸前刺绣。”微推对焦指尖和纹样，避免手部压住主要图案。":"“手轻抚胸前刺绣。”对焦指尖和纹样，避免手部压住主要图案。","shot-180\u0000近景 · 侧前方 · 花扇前景 · 缓慢横移\u0000持花饰团扇靠近胸口，轻轻微笑；\n横移让花扇与侧脸形成层次。":"持花饰团扇靠近胸口，轻轻微笑；\n让花扇与侧脸形成层次。","shot-181\u0000特写 · 斜侧 · 手部与扇柄 · 缓慢移动\u0000“双手轻扶扇柄，慢慢转动扇面。”缓移记录手部和扇面纹样变化。":"“双手轻扶扇柄，慢慢转动扇面。”记录手部和扇面纹样变化。","shot-182\u0000近景 · 侧前方转正面 · 团扇遮挡构图 · 缓慢移动\u0000“团扇放在脸侧，缓慢转头看镜头。”小幅移动呈现从遮挡到露出面部的变化。":"“团扇放在脸侧，缓慢转头看镜头。”呈现从遮挡到露出面部的变化。","shot-184\u0000特写 · 正面 · 扇面及礼服纹样 · 微推\u0000团扇置于腰腹，微推露出完整扇面和礼服纹样，避免双手遮挡。":"团扇置于腰腹，露出完整扇面和礼服纹样，避免双手遮挡。","shot-185\u0000近景 · 侧前方 · 面部居左 · 缓慢推进\u0000“望向侧方，轻轻微笑。”缓推突出妆容与头饰，保持近侧眼睛清晰。":"“望向侧方，轻轻微笑。”突出妆容与头饰，保持近侧眼睛清晰。","shot-187\u0000近景 · 正面 · 泡泡前景 · 小幅弧形绕拍\u0000举泡泡机朝镜头附近制造前景泡泡，小幅绕拍保留新娘表情，避免泡泡液喷到器材或造成地面湿滑。":"举泡泡机朝镜头附近制造泡泡，保留新娘表情；\n避免泡泡液喷到器材或造成地面湿滑。","shot-188\u0000中景 · 侧面 · 喜字背景 · 缓慢移动\u0000“侧身站好，先低头，再轻轻回望。”缓移保留喜字背景和回眸后的停顿。":"“侧身站好，先低头，再轻轻回望。”保留回眸后的停顿。","shot-191\u0000中景 · 正面 · 新娘居中 · 缓慢推进\u0000让新娘与两侧姐妹轮流挥手、说笑，缓推保留互动过程及所有人面部。":"让新娘与两侧姐妹轮流挥手、说笑，保留互动过程及所有人面部。","shot-193\u0000中景 · 正面 · 门框对称 · 缓慢推进\u0000新娘扶门框，伴娘从后靠近，笑着喊话；\n推进不阻挡门口通道。":"新娘扶门框，伴娘从后靠近，笑着喊话；\n不阻挡门口通道。","shot-195\u0000中近景 · 正面 · 紧凑群像 · 缓慢横移\u0000大家靠近镜头，自然变换手势；\n小幅横移兼顾每个人的脸，不挤压边缘人物。":"大家靠近镜头，自然变换手势；\n兼顾每个人的脸，不挤压边缘人物。","shot-197\u0000中景 · 正面 · 前后两排 · 缓慢横移\u0000新娘举手机，姐妹自然靠近一起笑；\n横移保持手机与群体关系。":"新娘举手机，姐妹自然靠近一起笑；\n保持手机与群体关系。","shot-198\u0000中景 · 正面 · 新娘居中 · 缓慢推进\u0000新娘抱稳宠物，伴娘自然靠近；\n缓推不过度接近宠物，保留群体合照。":"新娘抱稳宠物，伴娘自然靠近；\n不过度接近宠物，保留群体合照。","shot-199\u0000中景 · 正面 · 新娘居中 · 小幅弧形绕拍\u0000“举好横幅，先互相看看，再一起看镜头笑。”小幅绕拍保持横幅文字可读、人物脸部完整。":"“举好横幅，先互相看看，再一起看镜头笑。”保持横幅文字可读、人物脸部完整。","shot-201\u0000近景 · 正面 · 人宠贴近 · 缓慢推进\u0000在宠物放松时拍新娘抱它的自然互动，缓推保持距离，不勉强贴脸。":"在宠物放松时拍新娘抱它的自然互动，保持距离，不勉强贴脸。","shot-205\u0000中景 · 正面 · 多人横向构图 · 缓慢横移\u0000记录伴娘分发道具和讨论游戏的过程，横移兼顾多人关系，不要求重新演一遍。":"记录伴娘分发道具和讨论游戏的过程，兼顾多人关系，不要求重新演一遍。","shot-206\u0000中近景 · 正面 · 人物偏右 · 缓慢推进\u0000“把红包举起来，给镜头看看。”缓推保留红包与脸部，不让红包挡脸。":"“把红包举起来，给镜头看看。”不让红包挡脸。","shot-207\u0000中景 · 侧面 · 喜字虚化前景 · 缓慢推进\u0000借喜字作前景缓推，记录父亲布置婚房的动作，不打断准备。":"记录父亲布置婚房的动作，不打断准备。","shot-208\u0000中景 · 侧前方 · 果盘作前景 · 缓慢横移\u0000保持家人原有准备节奏，沿果盘横移记录摆放水果的手部及表情。":"保持家人原有准备节奏，记录摆放水果的手部及表情。","shot-209\u0000中全景 · 正面 · 喜字背景、果盘前景 · 缓慢横移\u0000从果盘前景缓慢横移，记录亲友自然交谈、笑容及互动，不刻意打断。":"记录亲友自然交谈、笑容及互动，不刻意打断。","shot-210\u0000中景 · 越肩 · 双侧人物框景 · 轻微跟摇\u0000提前对准即将相遇的亲友，轻微跟摇跟住招呼、握手或笑容。":"提前对准即将相遇的亲友，记录招呼、握手或笑容。","shot-211\u0000特写 · 侧面 · 喜字与双手 · 微推\u0000“把喜字贴平，手沿边缘轻轻抚一圈。”微推跟住双手和喜字边缘。":"“把喜字贴平，手沿边缘轻轻抚一圈。”跟住双手和喜字边缘。","shot-212\u0000中景 · 背面 · 窗框与虚化前景 · 缓慢推进\u0000从背面缓推，完整记录家人贴窗花，保持窗框与手部关系。":"完整记录家人贴窗花，保持窗框与手部关系。","shot-215\u0000中全景 · 门口斜侧 · 门框前景 · 缓慢横移\u0000借门框前景横移，记录家人铺平喜被及摆放物件，不干预原有准备节奏。":"记录家人铺平喜被及摆放物件，不干预原有准备节奏。","shot-216\u0000中景 · 侧前方 · 新娘居中、父母分列 · 缓慢推进\u0000请父母自然帮女儿整理礼服；\n缓推保留三人关系、手部和表情，不要求重复情绪。":"请父母自然帮女儿整理礼服；\n保留手部和表情，不要求重复情绪。","shot-217\u0000中景 · 侧面 · 母女相对 · 微推\u0000“帮女儿把领口整理好，看看她。”微推兼顾手部与母女表情。":"“帮女儿把领口整理好，看看她。”兼顾手部与母女表情。","shot-219\u0000中景 · 侧面 · 双人居左留白 · 缓慢推进\u0000若母女自然拥抱，缓推保留全过程；\n摆拍时可轻声引导，不催促情绪。":"若母女自然拥抱，保留全过程；\n摆拍时可轻声引导，不催促情绪。","shot-220\u0000特写 · 侧面 · 双手与手臂居中 · 微推\u0000微推记录母女轻抚手臂、握手的细节，不打断正在发生的拥抱。":"记录母女轻抚手臂、握手的细节，不打断正在发生的拥抱。","shot-222\u0000中近景 · 侧面 · 双人关系 · 缓慢推进\u0000若是摆拍，可引导母女靠近、互相看一眼；\n真实互动中保持安静，缓推捕捉表情。":"摆拍时可引导母女靠近、互相看一眼；\n真实互动中保持安静，捕捉表情。","shot-224\u0000全景 · 正面 · 人物偏右、庭院留白 · 缓慢横移\u0000女儿坐稳，母亲自然梳头；\n缓慢横移保留庭院与母女关系，避免挡住仪式。":"女儿坐稳，母亲自然梳头；\n保留庭院与母女关系，避免挡住仪式。","shot-225\u0000中景 · 侧前方 · 母女前后层次 · 微推\u0000微推记录母亲梳理头发或头饰的手部及表情，不干扰仪式。":"记录母亲梳理头发或头饰的手部及表情，不干扰仪式。","shot-226\u0000中景 · 正面 · 新娘居中 · 缓慢推进\u0000“爸妈靠近女儿，一起比手势。”缓推保持三人面部和手势完整。":"“爸妈靠近女儿，一起比手势。”保持三人面部和手势完整。","shot-228\u0000中景 · 正面 · 三人紧凑排列 · 缓慢推进\u0000“一起扶好喜字，靠近一点，看镜头。”缓推保留喜字与三人面部。":"“一起扶好喜字，靠近一点，看镜头。”保留喜字与三人面部。","shot-229\u0000中近景 · 侧前方 · 双人面部同框 · 小幅弧形绕拍\u0000“从背后抱住爸爸，逗他笑一下。”小幅绕拍兼顾两人面部，避免催促情绪。":"“从背后抱住爸爸，逗他笑一下。”兼顾两人面部，避免催促情绪。","shot-232\u0000中景 · 正面 · 三人并列 · 微推\u0000“靠紧一点，一起比心。”微推时保留三人面部及完整手势。":"“靠紧一点，一起比心。”保留三人面部及完整手势。","shot-233\u0000中景 · 正面 · 人群纵深、喜果前景 · 缓慢横移\u0000“把喜果举起来，朝镜头展示。”横移保留喜果与亲友表情，避免道具遮脸。":"“把喜果举起来，朝镜头展示。”保留亲友表情，避免道具遮脸。","shot-234\u0000中全景 · 正面 · 门框构图 · 缓慢推进\u0000“拿好福字，一起向镜头打招呼。”缓推保留福字和长辈、孩子的表情。":"“拿好福字，一起向镜头打招呼。”保留福字和长辈、孩子的表情。","shot-238\u0000中近景 · 越肩 · 红包与接收者表情 · 轻微跟摇\u0000轻微跟摇跟住红包从递出到接住，兼顾接收者笑容。":"跟住红包从递出到接住的动作，兼顾接收者笑容。","shot-239\u0000中景 · 侧面 · 坐姿与站姿人物同框 · 缓慢推进\u0000缓推记录室内接亲双方的说笑和互动，不打断游戏或真实对话。":"记录室内接亲双方的说笑和互动，不打断游戏或真实对话。","shot-243\u0000中景 · 背面 · 门框纵深 · 缓慢推进\u0000开门前缓推记录伴娘门内聚集、喊话和等待，注意保留现场声音。":"开门前记录伴娘门内聚集、喊话和等待，注意保留现场声音。","shot-248\u0000中景 · 斜侧 · 多人并列 · 缓慢推进\u0000缓推记录伴娘观看游戏时的笑容、手机拍摄和相互反应。":"记录伴娘观看游戏时的笑容、手机拍摄和相互反应。","shot-249\u0000中近景 · 侧前方 · 多人错落 · 轻微跟摇\u0000轻微跟摇跟随鼓掌、欢笑的人物，尽量保持动作前后完整。":"跟随鼓掌、欢笑的人物，尽量保持动作前后完整。","shot-251\u0000近景 · 侧前方 · 捧花虚化前景 · 缓慢推进\u0000缓推捕捉新娘听到话语后的眼神与表情变化，不用口令打断。":"捕捉新娘听到话语后的眼神与表情变化，不用口令打断。","shot-252\u0000中近景 · 侧前方 · 花束前景 · 缓慢推进\u0000借花束前景缓推记录新郎说话、微笑及眼神；\n保留同期声。":"记录新郎说话、微笑及眼神；\n保留同期声。","shot-257\u0000中景 · 越肩 · 新郎面部居中 · 缓慢推进\u0000从新娘身侧缓推记录新郎说话时的表情，保持收音，不遮挡主机位。":"从新娘身侧记录新郎说话时的表情，保持收音，不遮挡主机位。","shot-260\u0000中景 · 侧前方 · 绿植前景、两组人物 · 缓慢横移\u0000从不挡路的位置缓慢横移，记录长辈拥抱及祝福，保留现场声音。":"从不挡路的位置拍摄长辈拥抱及祝福，保留现场声音。","shot-263\u0000中景 · 侧面 · 两组拥抱关系 · 缓慢推进\u0000缓推记录新人敬茶后的拥抱和长辈反应，不打断祝福。":"记录新人敬茶后的拥抱和长辈反应，不打断祝福。","shot-266\u0000中近景 · 正面 · 新娘居中、亲友虚化 · 缓慢推进\u0000缓推捕捉改口后新娘的真实笑容和眼神，保留现场声音。":"捕捉改口后新娘的真实笑容和眼神，保留现场声音。","shot-268\u0000中景 · 正面 · 四人横向并列 · 缓慢推进\u0000“挨近一点，互相看看，再看镜头。”缓推保持四人面部完整。":"“挨近一点，互相看看，再看镜头。”保持四人面部完整。","shot-281\u0000中近景 · 斜侧 · 父母与车中新娘同框 · 缓慢横移\u0000在车辆停稳时，从安全位置小幅横移，保留父母与新娘的眼神、挥手和叮嘱。":"车辆停稳时从安全位置拍摄，保留父母与新娘的眼神、挥手和叮嘱。","shot-284\u0000中景 · 车外侧面 · 车门框景 · 缓慢推进\u0000车辆停稳、新娘坐稳后，记录朝亲友挥手；\n缓推时保持车门通道畅通。":"车辆停稳、新娘坐稳后，记录朝亲友挥手；\n保持车门通道畅通。","shot-287\u0000中近景 · 车外正侧面 · 车门框景 · 缓慢推进\u0000车辆停稳后引导新娘举起苹果、微笑看镜头；\n缓推保留苹果与面部。":"车辆停稳后，引导新娘举起苹果、微笑看镜头；\n保留苹果与面部。","shot-288\u0000中景 · 车外正侧面 · 新人居中 · 缓慢推进\u0000车辆停稳后引导新人靠近、牵手看镜头，缓推避免裁掉双人关系。":"车辆停稳后，引导新人靠近、牵手看镜头，避免裁掉双人关系。","shot-290\u0000中景 · 车内正面 · 前座框景 · 缓慢推进\u0000车辆停稳后引导新人靠近坐好，缓推保持双人面部和车内框景。":"车辆停稳后，引导新人靠近坐好，保持双人面部和车内框景。","shot-291\u0000近景 · 车外侧面 · 玻璃反射框景 · 缓慢横移\u0000车辆停稳后从车窗外小幅横移，对焦眼神，保留适量玻璃反射。":"车辆停稳后从车窗外拍摄，对焦眼神，保留适量玻璃反射。","shot-292\u0000特写 · 斜俯 · 手与服饰细节 · 微推\u0000“手自然放在扶手上，别遮住饰品。”微推突出手部与服饰细节。":"“手自然放在扶手上，别遮住饰品。”突出手部与服饰细节。","shot-293\u0000特写 · 斜俯 · 双手居中、柔光 · 微推\u0000“把手轻轻握在一起。”微推记录双手相握的过程及自然停顿。":"“把手轻轻握在一起。”记录双手相握的过程及自然停顿。","shot-295\u0000中近景 · 车内正侧面 · 双人紧凑构图 · 缓慢推进\u0000车辆停稳后引导新人靠肩聊天，缓推捕捉自然对视与表情。":"车辆停稳后，引导新人靠肩聊天，捕捉自然对视与表情。","shot-303\u0000中近景 · 正面 · 双人前后叠置 · 缓慢推进\u0000“从后面轻轻戳他的脸，两人做个俏皮表情。”缓推记录动作及自然笑容。":"“从后面轻轻戳他的脸，两人做个俏皮表情。”记录动作及自然笑容。","shot-305\u0000中景 · 正面 · 双人居中、床头背景 · 缓慢推进\u0000“并肩坐好，牵手看镜头微笑。”缓推保留双人关系，不裁掉交握的手。":"“并肩坐好，牵手看镜头微笑。”不裁掉交握的手。","shot-306\u0000特写 · 斜俯 · 手部偏右、服饰填充 · 微推\u0000“轻轻托住她的手，露出手镯和衣服细节。”微推对准交握的手与饰品。":"“轻轻托住她的手，露出手镯和衣服细节。”对准交握的手与饰品。","shot-307\u0000大全景 · 正面 · 中轴对称、通道引导线 · 缓慢推进\u0000宾客入场前沿通道中轴缓推，完整交代舞台、吊灯、花艺及空间纵深。":"宾客入场前沿通道中轴拍摄，完整交代舞台、吊灯、花艺及空间纵深。","shot-308\u0000中近景 · 斜侧 · 灯具前景、花艺层次 · 横移\u0000沿花艺横移，利用灯具前景交代层次，避免前景遮挡主体。":"沿花艺取景，避免灯具前景遮挡主体。","shot-309\u0000近景 · 斜侧 · 垂幔对角线、灯具层次 · 缓慢横移\u0000沿布幔对角线缓慢横移，控制灯具高光，保留轮廓和材质。":"沿布幔对角线拍摄，控制灯具高光，保留轮廓和材质。","shot-312\u0000全景 · 正面 · 双人分居两侧、花艺居中 · 固定（不断机）\u0000主机位全程不断机，完整记录誓词、双方回应及同期声，作为保底素材。":"主机位完整记录誓词、双方回应及同期声，作为保底素材。","shot-315\u0000中景 · 正面偏侧 · 前后排层次 · 缓慢横移\u0000在不影响宾客观看仪式的位置横移，捕捉笑容、举卡、鼓掌等自然反应。":"在不影响宾客观看仪式的位置捕捉笑容、举卡、鼓掌等自然反应。","shot-316\u0000中景 · 正面 · 多人横向层次 · 缓慢横移\u0000从宾客席侧边横移记录多人笑容、鼓掌及互动，不要求看镜头。":"从宾客席侧边记录多人笑容、鼓掌及互动，不要求看镜头。","shot-323\u0000中景 · 侧面 · 花艺前景、新郎居中 · 缓慢推进\u0000提前对准新郎，缓推记录等待到见到新娘时的真实表情，留住情绪变化。":"提前对准新郎，记录等待到见到新娘时的真实表情，留住情绪变化。","shot-329\u0000大全景 · 正面偏侧 · 舞台中轴、裙摆完整 · 缓慢推进\u0000整理裙摆拖尾后，引导新娘侧身轻轻回头；\n缓推保持拖尾、人物及场布完整。":"整理裙摆拖尾后，引导新娘侧身轻轻回头；\n保持拖尾、人物及场布完整。","shot-330\u0000中景 · 斜侧 · 新娘居中、逆光轮廓 · 缓慢推进\u0000“抱好花束，肩膀放松，慢慢回头看镜头。”缓推保留逆光轮廓及回头后的停顿。":"“抱好花束，肩膀放松，慢慢回头看镜头。”保留逆光轮廓及回头后的停顿。","shot-331\u0000中景 · 斜侧 · 双人居中、折射前景 · 缓慢横移\u0000“两人靠近站好，目光自然。”横移利用折射前景制造层次，避免光斑遮住面部。":"“两人靠近站好，目光自然。”避免折射光斑遮住面部。","shot-332\u0000全景 · 侧面 · 双人偏右、裙摆及舞台留白 · 缓慢横移\u0000“面对面牵手，保持自然对视。”整理裙摆后小幅横移，保留舞台留白及双人轮廓。":"“面对面牵手，保持自然对视。”整理裙摆，保留舞台留白及双人轮廓。","shot-333\u0000全景 · 背面斜侧 · 台阶纵深、拖尾完整 · 跟拍\u0000“牵手慢慢上台阶，回头看对方。”跟拍前确认台阶和裙摆安全，避免边走边倒退。":"“牵手慢慢上台阶，回头看对方。”拍摄前确认台阶和裙摆安全，避免边走边倒退。","shot-334\u0000中全景 · 背面斜侧 · 双人分居两侧、牵手居中 · 小幅弧形绕拍\u0000“牵着手往前走两步，再一起回头笑。”小幅绕拍跟随转头，保持两人在画面内。":"“牵着手往前走两步，再一起回头笑。”跟随转头，保持两人在画面内。","shot-335\u0000特写 · 侧面 · 双手居中、浅景深 · 微推\u0000“慢慢伸手，轻轻握住对方。”微推对焦双手，保留从伸手到相握的连续动作。":"“慢慢伸手，轻轻握住对方。”对焦双手，保留从伸手到相握的连续动作。","shot-336\u0000中近景 · 仰视 · 双人居中、灯幕占上方 · 缓慢推进\u0000在双方愿意时引导自然亲吻，低机位小幅推进，保持面部合焦。":"在双方愿意时引导自然亲吻，保持面部合焦。","shot-337\u0000中景 · 平视侧面 · 双人居中、灯幕层次 · 小幅弧形绕拍\u0000在双方愿意时引导轻轻拥抱亲吻，小幅绕拍保持双人脸部清晰，不要求反复亲吻。":"在双方愿意时引导轻轻拥抱亲吻，保持双人脸部清晰，不要求反复亲吻。","shot-022\u0000中景至近景 · 侧前方转侧面 · 衣摆遮挡 · 跟随推进\u0000“把西服甩起来，顺势穿上，让衣摆自然掠过镜头。”镜头顺势推进，完整保留遮挡过程。":"“把西服甩起来，顺势穿上，让衣摆自然掠过镜头。”完整保留遮挡过程。","shot-032\u0000特写 · 侧面至侧逆光 · 手与衣料 · 缓慢横移\u0000沿衣料缓慢熨烫，横移跟住手部与蒸汽，利用侧逆光突出蒸汽轮廓。":"沿衣料缓慢熨烫，跟住手部与蒸汽，突出蒸汽轮廓。"};
function shotGallery(shot,paths=Guide.photoPaths(shot),foldable=false,onGroupChange=()=>{}){
 const clean=Guide.cleanFieldText,notes=Guide.photoNotes(shot).map(clean),section=el('div','review-groups');
 const groups=Review.groups(data,shot,paths),controls=[];
 const initiallyDone=foldable&&taskDone(getDone(renderedRole),shot)&&new URLSearchParams(location.search).get('draft')!=='1';
 for(const [index,g] of groups.entries()){
  const paired=g.frames.length>1;
  const group=el('section','review-group '+(paired?'continuous-group':'single-group')+' '+(index%2?'tone-b':'tone-a'));group.dataset.reviewGroup=g.id;
  const values=Review.guidance(data,shot,g);const groupTitle=clean(values.title||shot.title)||shot.title;
  const independent=foldable;
  const normalizeText=v=>String(v||'').normalize('NFKC').replace(/[\s·，。；：、！？“”"'‘’.,;:!?()（）/／]/g,'');
  const technique=clean(values.technique);
  const direction=clean(values.direction);
  const repeatedTitle=normalizeText(groupTitle)===normalizeText(shot.title);
  const techniqueAsHeading=independent&&repeatedTitle&&!!technique;
  const displayTitle=techniqueAsHeading?technique:independent&&repeatedTitle?'参考 '+String(index+1):groupTitle;
  let groupHeading=null,indicator=null;
  if(independent||groupTitle!==shot.title){groupHeading=el('h4','review-title');groupHeading.append(el('span','review-title-copy',displayTitle));if(techniqueAsHeading)groupHeading.classList.add('review-technique-heading');if(independent){indicator=el('span','fold-indicator','⌃');indicator.setAttribute('aria-hidden','true');groupHeading.append(indicator)}group.append(groupHeading)}
  const gallery=el('div','shot-gallery'+(paired?' multi':''));
  
  g.frames.forEach((f,i)=>{
   const button=el('div','photo-button static-reference');const img=picture(f.path,'shot-photo',(values.title||g.title)+' · '+num(i));img.draggable=false;button.append(img);
   if(f.label)button.append(el('span','review-frame-label',f.label));
   const figure=el('figure','shot-figure');figure.dataset.reviewPath=f.path;figure.append(button);gallery.append(figure);
  });
  group.append(gallery);
  const guidance=el('div','review-frame-guidance unified-guidance');
  if(technique&&!techniqueAsHeading)guidance.append(el('p','review-frame-technique',technique));
  // Source-matched edits: keep custom guidance and the original technical fields intact.
  const displayDirection=compactReviewDirections[g.id+'\u0000'+technique+'\u0000'+direction]||direction;
  if(displayDirection&&normalizeText(displayDirection)!==normalizeText(technique))guidance.append(el('p','review-frame-direction',displayDirection));
  const covered=[technique,direction].map(normalizeText);
  const extra=[...new Set(g.frames.map(f=>notes[f.index]).filter(Boolean))].filter(n=>!covered.some(v=>v.includes(normalizeText(n))));
  if(extra.length)guidance.append(el('p','image-note',extra.join('；')));
  if(guidance.children.length)group.append(guidance);
  if(independent){
   const key=foldKey(shot,g.id);
   function apply(on,save=true){if(save)setFold(foldedGroups,key,on);group.classList.toggle('is-folded',on);gallery.hidden=on;guidance.hidden=on;indicator.textContent=on?'✓':'⌃';group.setAttribute('aria-expanded',String(!on));group.setAttribute('aria-label',displayTitle+(on?'，已收起，点击重新打开':'，点击收起'))}
   function change(){apply(!group.classList.contains('is-folded'));for(const c of controls)setFold(foldedGroups,c.key,c.node.classList.contains('is-folded'));onGroupChange(controls.length>0&&controls.every(c=>c.node.classList.contains('is-folded')))}
   group.setAttribute('role','button');group.tabIndex=0;
   group.addEventListener('click',e=>{e.stopPropagation();if(window.getSelection()?.toString())return;change()});
   group.addEventListener('keydown',e=>{if(e.target===group&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();change()}});
   controls.push({key,node:group,apply,change});apply(initiallyDone||foldedGroups.has(key),false)
  }
  section.append(group);
 }
 section.foldControls=controls;section.setAllFolded=on=>controls.forEach(c=>c.apply(on,false));section.toggleOnly=()=>{if(controls.length===1)controls[0].change()};
 return section;
}

function sharedPhotoSection(source){
 const section=el('details','scene-nav shared-photo-section');
 section.append(el('summary','','共用参考图 · '+source.r.title+' · '+source.count+' 张'));
 section.append(a(source.m.title,link(source.r,source.s,source.m)));
 if(!source.count){
  section.append(el('p','muted','来源环节暂未添加参考图。'));
  return section;
 }
 const cards=el('div','shot-list');
 for(const shot of source.shots){
  const card=el('article','shot-card');
  const caption=el('div','shot-copy');
  caption.append(el('h3','',shot.title));
  card.append(shotGallery(shot),caption);
  cards.append(card);
 }
 section.append(cards);
 return section;
}

function cover(m){return m?.shots.flatMap(Guide.photoPaths)[0]||scenePhotoSource(m)?.shots.flatMap(Guide.photoPaths)[0]||''}function roleCover(r){return r.cover||r.stages.flatMap(s=>s.modules).map(cover).find(Boolean)||''}function picture(path,cls,alt){const img=el('img',cls);img.src=Guide.url(path,images);img.alt=alt;img.loading='lazy';img.onerror=()=>{img.classList.add('missing-photo');img.alt='参考图无法读取：'+alt};return img}
function routeRow(r,s,i,active=false){const v=a('',link(r,s),'route-row'+(active?' current':'')),body=el('div','route-row-copy');body.append(el('strong','',s.title),scopeSummary(r,s.modules));v.append(el('span','route-no',num(i)),body,el('span','arrow','↗'));return v}
function frontRoutes(){
 const common=data.roles.find(r=>r.id==='shared');
 return data.roles.filter(r=>r.id==='groom'||r.id==='bride').map(r=>{
  if(!data.routeSchema)return {...r,stages:[...r.stages,...(common?.stages||[])]};
  const early=common?.stages.find(s=>s.id==='shared-morning'),own=r.stages.find(s=>s.id===r.id+'-morning');
  const morning={...(own||early||{id:r.id+'-morning',title:'开场空镜',note:''}),id:r.id+'-morning',modules:[...(early?.modules||[]),...(own?.modules||[])]};
  return {...r,stages:[...(morning.modules.length?[morning]:[]),...r.stages.filter(s=>s!==own),...(common?.stages||[]).filter(s=>s!==early)]};
 });
}
function home(){
 app.append(title('','婚礼拍摄',''));
 const grid=el('div','home-grid');
 for(const r of frontRoutes().sort((a,b)=>Number(b.id==='bride')-Number(a.id==='bride'))){
  const card=el('section','role-card'),entry=a('',link(r),'field-entry '+r.id),body=el('div','entry-copy');
  body.append(el('h2','',r.id==='groom'?'男方摄影师':'女方摄影师'));
  const art=el('div','role-illustration');art.setAttribute('role','img');art.setAttribute('aria-label',r.id==='groom'?'新郎单人插画':'新娘单人插画');const info=el('div','entry-info');info.append(body,el('span','entry-arrow','→'));entry.append(art,info);card.append(entry);grid.append(card)
 }
 app.append(grid);
 const settings=el('section','field-settings');settings.append(el('h2','wedding-settings-title','婚礼设置'),weddingPicker());app.append(settings);
}

let taskFilter='全部';
const WEDDINGS_KEY='enwan-local-weddings-v1',ACTIVE_KEY='enwan-local-wedding-active-v1',DEFAULT_WEDDING='original';
function weddings(){const raw=localStorage.getItem(WEDDINGS_KEY);if(!raw)return [{id:DEFAULT_WEDDING,name:'当前婚礼（原进度）'}];const parsed=JSON.parse(raw);if(!Array.isArray(parsed)||!parsed.some(x=>x.id===DEFAULT_WEDDING))throw Error('本地婚礼列表格式异常');return parsed}
function activeWedding(){const active=localStorage.getItem(ACTIVE_KEY)||DEFAULT_WEDDING;return weddings().find(x=>x.id===active)||weddings()[0]}
function progressKey(role){const w=activeWedding();return w.id===DEFAULT_WEDDING?'enwan-checklist-'+role:'enwan-wedding-'+w.id+'-checklist-'+role}
function weddingDateName(now=new Date()){return now.getFullYear()+' '+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')}
function weddingPicker(){
 const box=el('section','wedding-picker'),label=el('label','wedding-label','当前婚礼'),picker=el('select','wedding-select');picker.id='current-wedding-select';label.htmlFor=picker.id;
 try{const all=weddings(),active=activeWedding();for(const w of all){const option=el('option','',w.name);option.value=w.id;picker.append(option)}picker.value=active.id;
 picker.onchange=()=>{try{localStorage.setItem(ACTIVE_KEY,picker.value);render()}catch(e){alert('切换失败：'+e.message)}};
 const create=el('button','wedding-add','＋ 新建婚礼');create.type='button';
 const controls=el('div','wedding-controls');controls.append(picker,create);box.append(label,controls);
 const editor=el('form','wedding-create-form');editor.hidden=true;const input=el('input','wedding-name-input');input.type='text';input.maxLength=80;input.required=true;input.setAttribute('aria-label','婚礼名称');input.placeholder='日期及婚礼名称';
 const save=el('button','wedding-create-save','创建');save.type='submit';const cancel=el('button','wedding-create-cancel','取消');cancel.type='button';editor.append(input,save,cancel);box.append(editor);
 create.onclick=()=>{editor.hidden=false;input.value=weddingDateName();input.focus();input.setSelectionRange(input.value.length,input.value.length)};
 cancel.onclick=()=>{editor.hidden=true;create.focus()};
 editor.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;try{const all=weddings(),w={id:crypto.randomUUID(),name:name.slice(0,80)};all.push(w);localStorage.setItem(WEDDINGS_KEY,JSON.stringify(all));localStorage.setItem(ACTIVE_KEY,w.id);render()}catch(e){alert('创建失败：'+e.message)}};

 }catch(e){box.append(el('p','warning','本地婚礼进度不可用：'+e.message))}return box
}

function getDone(role){try{return new Set(JSON.parse(localStorage.getItem(progressKey(role))||'[]'))}catch{return new Set()}}
function taskDone(done,t){return [...(t.memberIds||[t.id]),...(t.previousShotId?[t.previousShotId]:[])].some(id=>done.has(id))}
function setDone(role,t,on){try{const key=progressKey(role),values=new Set(JSON.parse(localStorage.getItem(key)||'[]')),ids=[...(t.memberIds||[t.id]),...(t.previousShotId?[t.previousShotId]:[])];for(const id of ids)values.delete(id);if(on)values.add(t.id);localStorage.setItem(key,JSON.stringify([...values]));return true}catch(e){alert('拍摄进度未能保存：'+e.message);return false}}
function scope(r,modules){const done=getDone(r.id),tasks=modules.flatMap(m=>Guide.fieldTasks(m,r.id)),required=tasks.filter(t=>t.priority==='必拍'),count=tasks.filter(t=>taskDone(done,t)).length,missing=required.filter(t=>!taskDone(done,t)).length;return {count,total:tasks.length,missing,required:required.length}}
function scopeSummary(r,modules){const p=scope(r,modules),v=el('small','scope-summary');v.textContent=p.total?(p.count+'/'+p.total+' 已拍 · '+(p.missing?'必拍剩 '+p.missing:'必拍完成')):'暂无拍摄任务';return v}
function nextRequired(r){const done=getDone(r.id);for(const s of r.stages)for(const m of s.modules){const task=Guide.fieldTasks(m,r.id).find(t=>t.priority==='必拍'&&!taskDone(done,t));if(task)return {s,m,task}}return null}
function continueRequired(r){const next=nextRequired(r);if(!next)return el('p','field-complete','本组必拍任务已全部完成');const b=a('继续未拍必拍 · '+next.m.title,link(r,next.s,next.m),'field-continue');b.onclick=e=>{e.preventDefault();const target=link(r,next.s,next.m);filter='必拍';taskFilter='未拍';if(location.hash!==target){preserveFilters=true;location.hash=target}else{preserveFilters=false;render();window.scrollTo(0,0)}};return b}
let preserveFilters=false;
function resetProgress(r){if(!confirm('仅清空当前婚礼「'+r.title+'」的拍摄勾选？参考图和拍摄要求不会删除。'))return;try{const all=new Set(r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(x=>[x.id,x.previousShotId,...(x.mergedIds||[])].filter(Boolean)))));const key=progressKey(r.id),set=new Set(JSON.parse(localStorage.getItem(key)||'[]'));for(const id of all)set.delete(id);localStorage.setItem(key,JSON.stringify([...set]));render()}catch(e){alert('进度清空失败：'+e.message)}}

function progress(r){const stats=Guide.fieldStats(r),done=getDone(r.id),tasks=r.stages.flatMap(s=>s.modules.flatMap(m=>Guide.fieldTasks(m,r.id))),count=tasks.filter(t=>taskDone(done,t)).length;const modules=r.stages.flatMap(s=>s.modules),photos=new Set(modules.flatMap(m=>[...m.shots.flatMap(Guide.photoPaths),...(scenePhotoSource(m)?.shots||[]).flatMap(Guide.photoPaths)])).size;return {...stats,photos,count,requiredRemaining:tasks.filter(t=>t.priority==='必拍'&&!taskDone(done,t)).length,remaining:stats.tasks-count,pct:stats.tasks?Math.round(count/stats.tasks*100):0}}
function refreshProgress(r){const p=progress(r);document.querySelectorAll('[data-role-progress="'+r.id+'"]').forEach(x=>{x.querySelector('.progress-value').textContent=p.count+' / '+p.tasks+' 已拍 · 剩余 '+p.remaining+' · '+p.pct+'%';x.querySelector('.progress-fill').style.width=p.pct+'%';const remaining=x.querySelector('.required-remaining');if(remaining)remaining.textContent='必拍剩余 '+p.requiredRemaining;const next=x.querySelector('.field-next');if(next)next.replaceChildren(continueRequired(r))})}
function progressBlock(r){const p=progress(r),box=el('section','route-progress');box.dataset.roleProgress=r.id;let weddingName='';try{weddingName=activeWedding().name}catch{}if(weddingName)box.append(el('p','current-wedding','当前婚礼 · '+weddingName));box.append(el('p','route-counts',p.scenes+' 个拍摄环节 · '+p.tasks+' 个拍摄点 · '+p.photos+' 张参考图'),el('p','muted',p.required+' 必拍 · '+p.optional+' 选拍'));const track=el('div','progress-track'),fill=el('div','progress-fill');fill.style.width=p.pct+'%';track.append(fill);box.append(track,el('p','progress-value',p.count+' / '+p.tasks+' 已拍 · 剩余 '+p.remaining+' · '+p.pct+'%'),el('p','required-remaining','必拍剩余 '+p.requiredRemaining));const next=el('div','field-next');next.append(continueRequired(r));box.append(next);return box}
function filtersBar(){const bar=el('div','task-filterbar');for(const f of ['全部','未拍','已拍']){const button=el('button',taskFilter===f?'active':'',f);button.onclick=()=>{taskFilter=f;render()};bar.append(button)}return bar}
function sourceInfo(r,m){const section=el('div','source-specs'),seen=new Set();for(const src of (Guide.sourcesFor(m,r.id).length?Guide.sourcesFor(m,r.id):(m.sources||[]))){const box=el('div','source-spec');for(const [key,cls] of [['spec','scene-spec'],['tip','scene-tip']]){const t=Guide.cleanFieldText(src[key]);if(t&&!seen.has(t)){seen.add(t);box.append(el('p',cls,t))}}if(box.children.length)section.append(box)}return section}
function resumeKey(r){return 'enwan-field-resume-v30:'+progressKey(r.id)}
function rememberScene(r,s,m){try{localStorage.setItem(resumeKey(r),JSON.stringify([s.id,m.id]))}catch{}}
function resumeLink(r){try{const last=JSON.parse(localStorage.getItem(resumeKey(r))||'null');const s=r.stages.find(x=>x.id===last?.[0]),m=s?.modules.find(x=>x.id===last?.[1]);return m?a('继续 · '+m.title,link(r,s,m),'resume-link'):null}catch{return null}}
function sceneInfo(r,m){const v=sourceInfo(r,m);const note=Guide.cleanFieldText(m.note);if(note)v.prepend(el('p','scene-tip',note));if(!v.textContent.trim())return null;const details=el('details','field-requirements');details.append(el('summary','','本环节拍摄要求'),v);return details}
function sceneOptions(r,s,m){const select=el('select','field-scene-select');select.setAttribute('aria-label','切换拍摄环节');for(const st of r.stages){const group=el('optgroup');group.label=st.title;for(const mo of st.modules){const option=el('option','',mo.title+' · '+scope(r,[mo]).missing+' 必拍未拍');option.value=link(r,st,mo);group.append(option)}select.append(group)}select.value=link(r,s,m);select.onchange=()=>{location.hash=select.value};return select}
function fieldFilter(r,m){const bar=el('div','field-filters');const choices=[['全部','全部','全部'],['未拍必拍','必拍','未拍'],['未拍','全部','未拍'],['已拍','全部','已拍']];for(const [label,f,t] of choices){const b=el('button',filter===f&&taskFilter===t?'active':'',label);b.type='button';b.setAttribute('aria-pressed',String(filter===f&&taskFilter===t));b.onclick=()=>{filter=f;taskFilter=t;render();window.scrollTo(0,0)};bar.append(b)}return bar}
function fieldSceneStatus(r,m){const p=scope(r,[m]);return p.count+'/'+p.total+' 已拍 · 必拍剩 '+p.missing}
const LAST_ROLE='enwan-field-last-role-v31';
let initialRender=true,renderedRole='',stopStreamTracking=()=>{};
function sceneHeading(s,m){const head=el('h3','stream-scene-heading',m.title);head.dataset.sceneId=m.id;return head}
function scrollTask(node,behavior='instant'){if(!node)return;const move=()=>{const toolbar=document.querySelector('.stream-toolbar'),offset=toolbar?toolbar.getBoundingClientRect().height+8:105;const top=Math.max(0,window.scrollY+node.getBoundingClientRect().top-offset);window.scrollTo({top,behavior:'instant'})};if(behavior==='instant')move();else requestAnimationFrame(()=>requestAnimationFrame(move))}

// Four independent stage pages, with progress built into each page.
// Keep canonical stage/module hashes and the V42 progress storage keys.
const PHASES=[{id:'prepare',label:'准备',icon:'camera'},{id:'meet',label:'接亲',icon:'heart'},{id:'return',label:'返程',icon:'car'},{id:'ceremony',label:'典礼',icon:'rings'}];
const BRIDE_PHASES=[{id:'opening',label:'空镜',icon:'camera'},{id:'robe',label:'晨袍',icon:'robe'},{id:'xiuhe',label:'秀禾',icon:'dress'},{id:'relatives',label:'亲属',icon:'family'},...PHASES.slice(1)];
function phasesFor(r){return r.id==='bride'?BRIDE_PHASES:PHASES}
const RETURN_MODULES=new Set(['groom-meet-7','1fdf2528-8284-4a20-a8e0-58ff6b1ed201']);
const ICONS={camera:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',heart:'<path d="M20.8 8.5c0 4.1-8.8 10.2-8.8 10.2S3.2 12.6 3.2 8.5a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/>',car:'<path d="m4 11 2-6h12l2 6M3 11h18v7H3zM6 18v3M18 18v3M6 14h2m8 0h2"/>',rings:'<circle cx="9" cy="14" r="6"/><circle cx="15" cy="10" r="6"/>'};
Object.assign(ICONS,{robe:'<path d="m9 3-5 3-2 6 4 2 2-5-1 12h10l-1-12 2 5 4-2-2-6-5-3-3 7z"/><path d="m9 13 6 2"/>',dress:'<path d="m9 3-5 4 3 4 2-2v4l-3 8h12l-3-8V9l2 2 3-4-5-4-3 4z"/><path d="M9 13h6"/>',people:'<circle cx="8" cy="7" r="3"/><circle cx="16" cy="7" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M14 12a6 6 0 0 1 8 6v3"/>',family:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="13" r="2.5"/><path d="M1 19v-3a5 5 0 0 1 8-4M23 19v-3a5 5 0 0 0-8-4M7 22v-2a5 5 0 0 1 10 0v2"/>'});
function phaseIcon(key){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','23');svg.setAttribute('height','23');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('stroke-linecap','round');svg.setAttribute('aria-hidden','true');svg.innerHTML=ICONS[key];return svg}
function phaseOf(r,s,m){
 if(s.id==='groom-hotel'||/酒店|典礼/.test(s.title))return 'ceremony';
 if(s.id==='groom-return'||(s.id==='groom-meet'&&RETURN_MODULES.has(m?.id)))return 'return';
 if(s.id==='groom-meet')return 'meet';
 if(r.id==='bride'){
  const t=m?.title||'';
  if(/空镜/.test(t)||s.id==='bride-morning'||s.id==='shared-morning')return 'opening';
  if(/秀禾/.test(t))return 'xiuhe';
  if(/晨袍|化妆/.test(t))return 'robe';
  if(/父母|亲友|情感|伴娘/.test(t))return 'relatives';
  return s.id==='bride-family'?'relatives':'robe';
 }
 return 'prepare';
}
function phaseEntries(r,id){return r.stages.flatMap(s=>s.modules.map(m=>({s,m}))).filter(({s,m})=>phaseOf(r,s,m)===id)}
function phaseHash(r,id){return link(r,{id})}
function phaseScope(r,list){return scope(r,list.map(x=>x.m))}
function moduleFinished(r,m){const p=scope(r,[m]);return p.total>0&&(p.required?p.missing===0:p.count===p.total)}
// Compact navigation groups: related original modules share a visible tab, but retain their identities.
function tabGroup(s,m){
 const t=m.title||'';
 if(/空镜/.test(t)&&!/婚车|酒店/.test(t))return ['opening','空镜'];
 if(/婚车/.test(t))return ['wedding-car','婚车'];
 if(/新郎酷炫造型/.test(t))return ['groom-pose','新郎造型'];
 if(/新郎情感/.test(t))return ['groom-emotion','情感镜头'];
 if(/新郎父母/.test(t))return ['groom-parents','父母'];
 if(/新郎亲友/.test(t))return ['groom-relatives','亲友'];
 if(/新娘情感/.test(t))return ['bride-emotion','情感镜头'];
 if(/新娘晨袍单人/.test(t))return ['bride-robe','晨袍'];
 if(/新娘伴娘晨袍/.test(t))return ['bridesmaids-robe','晨袍伴娘'];
 if(/新娘伴娘秀禾/.test(t))return ['bridesmaids-xiuhe','秀禾伴娘'];
 if(/秀禾服单人/.test(t))return ['bride-xiuhe','秀禾'];
 if(/秀禾服换妆/.test(t))return ['bride-change','换妆'];
 if(/伴娘：/.test(t))return ['bride-maids','伴娘'];
 if(/新娘父母/.test(t))return ['bride-parents','父母'];
 if(/新娘亲友/.test(t))return ['bride-relatives','亲友'];
 if(s.id==='groom-departure')return ['departure','出发'];
 const short={'挤门、进门镜头':'进门','游戏镜头':'游戏','献花、亲吻':'献花亲吻','女方家接亲仪式':'接亲仪式','女方家改口仪式':'敬茶改口','女方出发仪式':'告别','双人车内镜头':'车内','男方家接亲仪式':'男方仪式','男方家双人镜头':'双人','酒店场布空镜':'场布','酒店典礼':'仪式','婚礼pose':'摆拍'};
 return [m.id,short[t]||t];
}
function groupTabs(list){const map=new Map();for(const x of list){const [id,title]=tabGroup(x.s,x.m);if(!map.has(id))map.set(id,{id,title,items:[]});map.get(id).items.push(x)}return [...map.values()]}
function tabTasks(r,t){return t.items.flatMap(({m})=>Guide.fieldTasks(m,r.id))}
function tabFinished(r,t){const all=tabTasks(r,t),must=all.filter(x=>x.priority==='必拍'),targets=must.length?must:all,done=getDone(r.id);return targets.length>0&&targets.every(x=>taskDone(done,x))}
let viewFilter='pending',filterContext='',lastBatch=null;
function render(restoreScroll=0){
 stopStreamTracking();document.getElementById('phase-fixed-nav')?.remove();app.replaceChildren();document.body.classList.remove('field-scene-mode','field-route-mode','stream-mode','phase-mode','role-groom','role-bride');
 let parts;try{parts=location.hash.slice(1).split('/').map(decodeURIComponent)}catch{parts=[]}
 const routes=frontRoutes();
 if(initialRender&&!location.hash&&!new URLSearchParams(location.search).has('draft')){try{const last=localStorage.getItem(LAST_ROLE);if(routes.some(x=>x.id===last)){history.replaceState(null,'',link({id:last}));parts=[last]}}catch{}}
 const r=routes.find(x=>x.id===parts[0]);if(!r){renderedRole='';initialRender=false;home();return}
 const newRole=initialRender||renderedRole!==r.id;
 initialRender=false;renderedRole=r.id;try{localStorage.setItem(LAST_ROLE,r.id)}catch{}
 document.body.classList.add('stream-mode','phase-mode','role-'+r.id);
 const requestedStage=r.stages.find(s=>s.id===parts[1]),requestedModule=requestedStage?.modules.find(m=>m.id===parts[2]);
 const phases=phasesFor(r);
 if(r.id==='bride'&&['maids','parents'].includes(parts[1]))parts[1]='relatives';
 let phase=phases.find(p=>p.id===parts[1]);
 // Migrate legacy bride prepare links (including tab ids) without changing task IDs.
 if(!phase&&r.id==='bride'&&parts[1]==='prepare'){
  const oldTab=parts[2]?.startsWith('tab:')?parts[2].slice(4):null;
  const oldItem=r.stages.flatMap(s=>s.modules.map(m=>({s,m}))).find(({s,m})=>oldTab?tabGroup(s,m)[0]===oldTab:m.id===parts[2]);
  if(oldItem)phase=phases.find(p=>p.id===phaseOf(r,oldItem.s,oldItem.m));
 }
 if(!phase&&requestedStage)phase=phases.find(p=>p.id===phaseOf(r,requestedStage,requestedModule));
 if(!phase&&parts.length===1){try{const last=JSON.parse(localStorage.getItem(resumeKey(r))||'null'),s=r.stages.find(s=>s.id===last?.[0]),m=s?.modules.find(m=>m.id===last?.[1]);if(m){phase=phases.find(p=>p.id===phaseOf(r,s,m));parts=[r.id,s.id,m.id]}}catch{}}
 phase=phase||phases[0];
 const list=phaseEntries(r,phase.id),allModules=list.map(x=>x.m);
 let selected=list.find(x=>x.s.id===parts[1]&&x.m.id===parts[2]);
 if(!selected&&parts[2]&&parts[2]!=='all')selected=list.find(x=>x.m.id===parts[2]);
 if(!selected&&parts[2]!=='all'&&requestedStage)selected=list.find(x=>x.s.id===requestedStage.id);
 const ctx=r.id+':'+phase.id;
 if(filterContext!==ctx){viewFilter=new URLSearchParams(location.search).get('draft')==='1'?'all':'pending';filterContext=ctx}
 const tabs=groupTabs(list);
 const isVisible=x=>true;
 const available=tabs.filter(t=>viewFilter==='all'||!tabFinished(r,t));
 const requestedTab=parts[2]?.startsWith('tab:')?parts[2].slice(4):null;
 let active=tabs.find(t=>t.id===requestedTab)||tabs.find(t=>selected&&t.items.some(x=>x.m.id===selected.m.id));
 if(active&&!available.includes(active))active=null;
 active=active||available[0];
 // Direct legacy links still open that original module first; ordinary tabs show the compact group.
 const activeItems=active?active.items.filter(isVisible):[];
 const explicitModule=selected&&activeItems.some(x=>x.m.id===selected.m.id)?selected:null;
 if(active&&!explicitModule){const hash=phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(active.id);if(location.hash!==hash)history.replaceState(null,'',hash)}
 if(explicitModule)rememberScene(r,explicitModule.s,explicitModule.m);
 else if(activeItems[0])rememberScene(r,activeItems[0].s,activeItems[0].m);
 const work=el('div','stream-content phase-content'),toolbar=el('div','stream-toolbar phase-toolbar'),row=el('div','stream-topline');
 const roleSwitch=a(r.id==='groom'?'男方摄影师 ↔':'女方摄影师 ↔','#home','stream-role');
 const progressLabel=el('small','stream-progress');
 const showAll=el('button','phase-toggle-all',viewFilter==='all'?'仅待拍':'全部');showAll.type='button';showAll.setAttribute('aria-pressed',String(viewFilter==='all'));
 showAll.onclick=()=>{viewFilter=viewFilter==='all'?'pending':'all';render(app.scrollTop)};
 row.append(roleSwitch,progressLabel,showAll);toolbar.append(row);
 const undoBatch=el('button','phase-undo-batch','撤销');undoBatch.type='button';
 undoBatch.onclick=()=>{const record=lastBatch;if(!record||record.key!==progressKey(r.id))return;try{const current=getDone(r.id);for(const id of record.ids)current.delete(id);for(const id of record.prior)current.add(id);localStorage.setItem(record.key,JSON.stringify([...current]));for(const st of r.stages)for(const m of st.modules)for(const task of Guide.fieldTasks(m,r.id))if(record.ids.includes(task.id))clearTaskFolds(task);lastBatch=null;history.replaceState(null,'',record.hash);render(record.scroll||0)}catch(e){alert('撤销失败：'+e.message)}};
 if(lastBatch?.key===progressKey(r.id))row.insertBefore(undoBatch,showAll);
 const summary=el('section','phase-summary');summary.dataset.phase=phase.id;
 const titleRow=el('div','phase-title-row'),heading=el('strong','phase-title',phase.label),percentage=el('small','phase-percentage');titleRow.append(heading,percentage);summary.append(titleRow);
 const progressTrack=el('div','phase-track'),progressFill=el('div','phase-fill');progressTrack.append(progressFill);summary.append(progressTrack);toolbar.append(summary);
 const grid=el('nav','phase-module-grid'),moduleButtons=new Map();grid.setAttribute('aria-label','拍摄环节');
 for(const t of available){
  const b=a('',phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(t.id),'phase-module'+(active?.id===t.id?' active':''));
  b.dataset.tab=t.id;b.dataset.module=t.items[0].m.id;
  if(active?.id===t.id)b.setAttribute('aria-current','page');
  b.append(el('span','phase-module-name',t.title),el('small','phase-module-progress'));
  b.onclick=e=>{e.preventDefault();const hash=b.getAttribute('href');if(location.hash!==hash)location.hash=hash;else render()};
  grid.append(b);moduleButtons.set(t.id,b)
 }
 // A sole module identical to its stage adds no navigation choice.
 if(!(tabs.length===1&&tabs[0].title===phase.label))toolbar.append(grid);
 const activeBar=el('div','phase-active-bar');let batchButton=null;const shotIndex=el('nav','phase-shot-index');shotIndex.setAttribute('aria-label','本环节拍摄对象');
 if(active){
  activeBar.append(shotIndex);
  batchButton=el('button','phase-batch-done');batchButton.type='button';
  batchButton.onclick=()=>{
   const all=tabTasks(r,active),required=all.filter(x=>x.priority==='必拍'),eligible=required.length?required:all,wasComplete=tabFinished(r,active),targets=eligible.filter(x=>wasComplete||!taskDone(getDone(r.id),x));if(!targets.length)return;
   try{const key=progressKey(r.id),done=getDone(r.id),ids=new Set(targets.flatMap(t=>[...(t.memberIds||[t.id]),t.id,...(t.previousShotId?[t.previousShotId]:[])])),prior=[...ids].filter(id=>done.has(id));for(const id of ids)done.delete(id);if(!wasComplete)for(const t of targets)done.add(t.id);localStorage.setItem(key,JSON.stringify([...done]));for(const t of targets)clearTaskFolds(t);
    lastBatch={key,ids:[...ids],prior,hash:location.hash,scroll:app.scrollTop};
    if(!wasComplete&&viewFilter!=='all'){const i=tabs.indexOf(active),following=tabs.slice(i+1).find(t=>!tabFinished(r,t))||tabs.slice(0,i).find(t=>!tabFinished(r,t));history.replaceState(null,'',following?phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(following.id):phaseHash(r,phase.id))}
    render()
   }catch(e){alert('拍摄进度未能保存：'+e.message)}
  };activeBar.append(batchButton);toolbar.append(activeBar)
 }
 work.append(toolbar);
 const layout=el('div','phase-layout'),sidebar=el('nav','phase-navigation');sidebar.setAttribute('aria-label','拍摄阶段');sidebar.id='phase-fixed-nav';
 const navButtons=new Map();
 for(const p of phases){const b=a('',phaseHash(r,p.id),'phase-tab'+(p.id===phase.id?' active':''));b.dataset.phase=p.id;if(p.id===phase.id)b.setAttribute('aria-current','page');b.append(phaseIcon(p.icon),el('span','phase-tab-label',p.label),el('small','phase-tab-count'));sidebar.append(b);navButtons.set(p.id,b)}
 const main=el('div','phase-main');layout.append(main);work.append(layout);
 if(!active)main.append(el('p','phase-empty','本阶段待拍环节已完成。点击“全部”可查看或修改。'));
 const entries=[],stageList=el('div','stream-list'),indexLinks=new Map(),sectionNodes=new Map();
 const shown=activeItems;
 const matches=x=>viewFilter==='all'||(!x.pending&&!taskDone(getDone(r.id),x));
 const grouped=shown.length>1;
 function jumpTo(node){if(!node?.isConnected)return;const offset=toolbar.getBoundingClientRect().bottom;app.scrollTop+=node.getBoundingClientRect().top-offset-6;}
 function addIndex(id,label,node){const b=el('button','phase-shot-link',label);b.type='button';b.dataset.target=id;b.onclick=()=>jumpTo(node);shotIndex.append(b);indexLinks.set(id,b);return b}
 for(const {s,m} of shown){
  const matching=Guide.fieldCards(m,r.id).filter(matches);if(!matching.length&&viewFilter!=='all')continue;
  const section=el('section','stream-stage'),scene=el('section','stream-scene'),sceneHead=sceneHeading(s,m);scene.append(sceneHead);
  if(grouped){sceneHead.classList.add('compact-subheading');sectionNodes.set(m.id,section);const name=m.id==='groom-morning-detail'?'服装细节':m.title;addIndex(m.id,name,section)}else{sceneHead.classList.add('visually-hidden')}
  const req=sceneInfo(r,m);if(req)scene.append(req);
  const source=scenePhotoSource(m);if(source&&viewFilter==='all')scene.append(sharedPhotoSection(source));
  const cards=el('div','shot-list');
   for(const x of Guide.fieldCards(m,r.id)){
    if(!matches(x))continue;
    const card=el('article','shot-card stream-card'+(x.pending?' pending-card':''));card.dataset.shotId=x.id;
    const paths=Guide.photoPaths(x);if(paths.length===1)card.classList.add('single-task-card',cards.children.length%2?'tone-b':'tone-a');const head=el('div','stream-task-head'),title=el('div','stream-task-title'),priority=el('span','priority '+(x.priority==='必拍'?'required':''),x.priority);
    title.append(priority,el('h2','',x.title));head.append(title);
    const content=el('div','stream-task-content');const camera=Guide.cleanFieldText(x.camera),note=Guide.cleanFieldText(x.note);let gallery=null,markTask=null;if(camera)content.append(el('p','camera',camera));if(note)content.append(el('p','shot-note',note));if(paths.length){gallery=shotGallery(x,paths,true,allFolded=>{if(markTask&&allFolded!==entry.done)markTask(allFolded,true)});content.append(gallery)}else content.append(el('p','stream-no-photo','无参考图'));
    const entry={x,m,s,card,done:false,expanded:false,head,content};entries.push(entry);
    const taskKey=foldKey(x),indicator=el('span','fold-indicator','⌃');indicator.setAttribute('aria-hidden','true');title.append(indicator);
    title.setAttribute('role','button');title.tabIndex=0;title.setAttribute('aria-label',x.title+'，展开或收起');
    function applyTaskFold(on){setFold(foldedTasks,taskKey,on);card.classList.toggle('task-folded',on);content.hidden=on;indicator.textContent=on?'⌄':'⌃';title.setAttribute('aria-expanded',String(!on))}
    const toggleTask=()=>{if(foldedTasks.has(taskKey)){applyTaskFold(false);return}if(gallery?.foldControls.length===1&&!x.pending){gallery.toggleOnly();return}applyTaskFold(true)};
    card.addEventListener('click',e=>{if(e.target.closest('button,input,a,select,textarea,[data-review-group][role="button"]')||window.getSelection()?.toString())return;toggleTask()});
    title.addEventListener('keydown',e=>{if(e.target===title&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleTask()}});
    applyTaskFold(foldedTasks.has(taskKey));
    if(!grouped){const indexButton=addIndex(x.id,x.title.trim(),card);indexButton.onclick=()=>{applyTaskFold(false);jumpTo(card)}}
    if(!x.pending){
     const action=el('button','stream-done compact-task-done');action.type='button';
     const input=el('input','task-check stream-check');input.type='checkbox';input.checked=taskDone(getDone(r.id),x);input.tabIndex=-1;input.setAttribute('aria-label',x.title);
     const state=()=>{card.classList.toggle('is-done',entry.done);card.classList.add('stream-expanded');input.checked=entry.done;action.textContent=entry.done?'✓':'○';action.setAttribute('aria-label',(entry.done?'撤销完成 ':'完成 ')+x.title);action.setAttribute('aria-pressed',String(entry.done));content.hidden=foldedTasks.has(taskKey);title.classList.toggle('stream-completed',entry.done)};
     entry.done=input.checked;state();
     function mark(on,fromFold=false){
      const key=progressKey(r.id),ids=[...new Set([...(x.memberIds||[x.id]),x.id,...(x.previousShotId?[x.previousShotId]:[])])],before=getDone(r.id),prior=ids.filter(id=>before.has(id));
      if(!setDone(r.id,x,on)){input.checked=entry.done;return}
      lastBatch={key,ids,prior,hash:location.hash,scroll:app.scrollTop};entry.done=on;if(!fromFold||on)clearTaskFolds(x);if(!fromFold){applyTaskFold(false);gallery?.setAllFolded(on)}state();
      if(viewFilter!=='all'&&active&&tabFinished(r,active)){
       const i=tabs.indexOf(active),following=tabs.slice(i+1).find(t=>!tabFinished(r,t))||tabs.slice(0,i).find(t=>!tabFinished(r,t));
       history.replaceState(null,'',following?phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(following.id):phaseHash(r,phase.id));render()
      }else{
       if(viewFilter!=='all'&&on){
        const next=entries.slice(entries.indexOf(entry)+1).find(e=>e.card.isConnected&&!e.done);
        const nextTop=next?.card.getBoundingClientRect().top,oldTop=card.getBoundingClientRect().top,barBottom=toolbar.getBoundingClientRect().bottom;
        card.remove();if(!grouped){indexLinks.get(x.id)?.remove();indexLinks.delete(x.id)}if(!cards.querySelector('.stream-card')){section.remove();indexLinks.get(m.id)?.remove();indexLinks.delete(m.id)}
        if(next?.card.isConnected&&nextTop>barBottom&&oldTop<barBottom){const top=next.card.getBoundingClientRect().top;if(top<barBottom)app.scrollTop+=top-barBottom-5}
       }
       if(!undoBatch.isConnected)row.insertBefore(undoBatch,showAll);
       updateProgress()
      }
     }
     markTask=mark;action.onclick=()=>mark(!entry.done);input.onchange=()=>mark(input.checked);
     head.append(input,action);
    }
    card.append(head,content);cards.append(card)
   }
  scene.append(cards);section.append(scene);stageList.append(section)
 }
 const completion=el('p','stream-completion');
 completion.textContent=entries.length?'':(viewFilter==='required'?'本范围必拍任务已全部完成':viewFilter==='pending'?'本阶段待拍环节已完成':viewFilter==='done'?'本范围暂无已拍任务':'本范围暂无拍摄任务');
 main.append(stageList,completion);app.append(work);document.body.append(sidebar);
 function updateProgress(){
  const total=progress(r),p=scope(r,allModules),pct=p.total?Math.round(p.count/p.total*100):0;
  progressLabel.textContent='全天必拍剩 '+total.requiredRemaining;
  percentage.textContent='必拍 '+(p.required-p.missing)+'/'+p.required;progressFill.style.width=(p.required?Math.round((p.required-p.missing)/p.required*100):pct)+'%';
  for(const [key,b] of navButtons){const phaseList=groupTabs(phaseEntries(r,key)),n=phaseList.filter(t=>tabFinished(r,t)).length;b.querySelector('.phase-tab-count').textContent=n+'/'+phaseList.length;b.classList.toggle('complete',phaseList.length>0&&n===phaseList.length)}
  for(const t of tabs){const b=moduleButtons.get(t.id);if(!b)continue;const v=scope(r,t.items.map(x=>x.m)),done=tabFinished(r,t);b.classList.toggle('complete',done);b.querySelector('.phase-module-progress').textContent=done?'✓':v.required?(v.required-v.missing)+'/'+v.required:v.count+'/'+v.total;}
  for(const [id,b] of indexLinks){const entry=entries.find(e=>e.x.id===id);const module=shown.find(({m})=>m.id===id);b.classList.toggle('complete',entry?entry.done:module?moduleFinished(r,module.m):false)}
  if(active&&batchButton){const tasks=tabTasks(r,active),must=tasks.filter(t=>t.priority==='必拍'),target=must.length?must:tasks,done=getDone(r.id),n=target.filter(t=>taskDone(done,t)).length;
   const complete=target.length>0&&n===target.length;batchButton.disabled=target.length===0;batchButton.textContent=complete?'✓ 已完成':'本环节拍完';batchButton.classList.toggle('complete',complete);batchButton.setAttribute('aria-pressed',String(complete));batchButton.setAttribute('aria-label',active.title+(complete?'取消完成':must.length?'必拍拍完':'拍完'))
  }
 }
 updateProgress();
 app.scrollTop=restoreScroll;window.scrollTo(0,0);
}

function showLoadError(e){let v=document.getElementById('load-warning');if(!v){v=el('p','warning');v.id='load-warning';document.querySelector('.site-top').after(v)}v.textContent='手册刷新失败，仍显示上次已加载内容：'+e.message}let initialPhotoOptimization=true;async function load(){try{let v=new URLSearchParams(location.search).get('draft')==='1'?await Guide.readDraft():null;if(v&&initialPhotoOptimization){initialPhotoOptimization=false;try{const result=await Guide.optimizeLocalDraft(v);v=result.draft;if(result.report?.changed)try{localStorage.setItem('enwan-guide-updated',String(Date.now()))}catch{}}catch{v=await Guide.readDraft()||v}}if(v){data=Guide.validate(v.data);images=v.images||{}}else{data=await Guide.published();images={}}}catch(e){if(!data)throw Error('手册读取失败，未覆盖任何数据：'+e.message);throw e}Review.consolidate(data);render()}
try{await load();navigator.serviceWorker?.addEventListener('controllerchange',()=>load().catch(showLoadError));window.addEventListener('hashchange',()=>{render()});window.addEventListener('storage',e=>{if(e.key==='enwan-guide-updated')load().catch(showLoadError);else if((e.key?.startsWith('enwan-checklist-')||e.key?.startsWith('enwan-wedding-')||e.key===WEDDINGS_KEY||e.key===ACTIVE_KEY)){const y=scrollY;render();window.scrollTo(0,y)}});window.addEventListener('pageshow',e=>{if(e.persisted)load().catch(showLoadError)})}catch(e){app.replaceChildren(el('p','warning',e.message))}})();
