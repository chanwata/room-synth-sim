# 9. Acceptance Tests

1. 任意多角形の部屋を作成・再編集できる
2. スピーカー、マイク、演奏者、聴者、壁をドラッグと数値で配置できる
3. 聴者／演奏者をクリック・一覧・ショートカットで切替しクロスフェードする
4. 距離により音量が変化する
5. 距離/343m/s相当の遅延が確認できる
6. 指向性により前後でgainが変わる
7. 壁材質により減衰・高域が変わる
8. 身体遮蔽によりgain・高域が変わる
9. 頭部遮蔽により左右差が生じる
10. 仮想マイク信号がgraphへ入る
11. FeedbackDelay経由で再帰が成立する
12. Delayなし循環はcompile error
13. Emergency Stopで即時ミュート
14. 演奏UI操作がparameterとgesture historyへ反映
15. body historyを10Hzで保存
16. 一定方向の持続でfacing attentionを記録
17. 未使用履歴が減衰
18. 複数sessionの各layerを別weightで混合
19. 過去時点から再開時にbranchを生成
20. .roomsynth保存→再読込で復元
21. Undo/Redoが正確に動作
22. 16 speakers / 16 mics / 16 bodiesで重大な音切れなし
23. 解析レイヤーを個別表示
24. 聴取モードで解析情報を非表示
25. NaN/過大信号時に該当経路を停止し安全を維持
