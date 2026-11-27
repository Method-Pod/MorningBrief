/**
 * Os ícones do app, com os nomes que o código já usava.
 *
 * O desenho é nosso e mora em src/icones (fonte: src/icones/icons.json, gerado
 * pela skill generate-icons). Este arquivo só dá a cada desenho o nome que ele
 * tinha no lucide-react, para a troca não mexer em nenhuma tela: quem escrevia
 * `<Trash2 size={14} />` continua escrevendo igual.
 *
 * Duas coisas do lucide que as telas usam e o pacote gerado não faz sozinho:
 *
 * - `strokeWidth` — o check dos checklists é mais grosso (3, 3,5). O pacote
 *   grava a espessura em cada traço; aqui ela vai para o <svg> e a regra
 *   `.mb-ic` do globals.css faz os traços herdarem.
 * - `fill` por classe — a estrela cheia da leitura usa `fill-warn`. Pelo mesmo
 *   caminho: o <svg> nasce com fill="none" e os traços herdam o que vier.
 *
 * A cor é sempre a do texto em volta (currentColor), como antes. O icons.css do
 * pacote NÃO é importado de propósito: ele pintaria todo ícone de cinza e o
 * botão roxo perderia o ícone branco.
 */
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes } from "react";
import * as I from "@/icones/src";
import type { IconProps } from "@/icones/src";

/** Espessura do traço do desenho; a mesma do icon-style.json. */
const TRACO = 1.75;

export type Icone = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

function ajustar(Desenho: I.Icon, nome: string): Icone {
  const Componente = forwardRef<SVGSVGElement, IconProps>(function Icone(
    { className, strokeWidth = TRACO, ...props },
    ref
  ) {
    return (
      <Desenho
        ref={ref}
        className={className ? `mb-ic ${className}` : "mb-ic"}
        fill="none"
        strokeWidth={strokeWidth}
        {...props}
      />
    );
  });
  Componente.displayName = nome;
  return Componente;
}

export const AlertCircle = /* @__PURE__ */ ajustar(I.AlertCircleIcon, "AlertCircle");
export const AlertTriangle = /* @__PURE__ */ ajustar(I.AlertTriangleIcon, "AlertTriangle");
export const AlignCenter = /* @__PURE__ */ ajustar(I.AlignCenterIcon, "AlignCenter");
export const AlignJustify = /* @__PURE__ */ ajustar(I.AlignJustifyIcon, "AlignJustify");
export const AlignLeft = /* @__PURE__ */ ajustar(I.AlignLeftIcon, "AlignLeft");
export const AlignRight = /* @__PURE__ */ ajustar(I.AlignRightIcon, "AlignRight");
export const Archive = /* @__PURE__ */ ajustar(I.ArchiveIcon, "Archive");
export const ArchiveRestore = /* @__PURE__ */ ajustar(I.ArchiveRestoreIcon, "ArchiveRestore");
export const ArrowLeft = /* @__PURE__ */ ajustar(I.ArrowLeftIcon, "ArrowLeft");
export const ArrowRight = /* @__PURE__ */ ajustar(I.ArrowRightIcon, "ArrowRight");
export const ArrowUpRight = /* @__PURE__ */ ajustar(I.ArrowUpRightIcon, "ArrowUpRight");
export const Baseline = /* @__PURE__ */ ajustar(I.BaselineIcon, "Baseline");
export const Bell = /* @__PURE__ */ ajustar(I.BellIcon, "Bell");
export const Bold = /* @__PURE__ */ ajustar(I.BoldIcon, "Bold");
export const BookOpen = /* @__PURE__ */ ajustar(I.BookOpenIcon, "BookOpen");
export const Building2 = /* @__PURE__ */ ajustar(I.BuildingIcon, "Building2");
export const CalendarClock = /* @__PURE__ */ ajustar(I.CalendarClockIcon, "CalendarClock");
export const CalendarDays = /* @__PURE__ */ ajustar(I.CalendarDaysIcon, "CalendarDays");
export const CalendarRange = /* @__PURE__ */ ajustar(I.CalendarRangeIcon, "CalendarRange");
export const Camera = /* @__PURE__ */ ajustar(I.CameraIcon, "Camera");
export const Check = /* @__PURE__ */ ajustar(I.CheckIcon, "Check");
export const CheckCircle2 = /* @__PURE__ */ ajustar(I.CheckCircleIcon, "CheckCircle2");
export const ChevronDown = /* @__PURE__ */ ajustar(I.ChevronDownIcon, "ChevronDown");
export const ChevronLeft = /* @__PURE__ */ ajustar(I.ChevronLeftIcon, "ChevronLeft");
export const ChevronRight = /* @__PURE__ */ ajustar(I.ChevronRightIcon, "ChevronRight");
export const ChevronsLeft = /* @__PURE__ */ ajustar(I.ChevronsLeftIcon, "ChevronsLeft");
export const ClipboardCopy = /* @__PURE__ */ ajustar(I.ClipboardCopyIcon, "ClipboardCopy");
export const Clock = /* @__PURE__ */ ajustar(I.ClockIcon, "Clock");
export const Cloud = /* @__PURE__ */ ajustar(I.CloudIcon, "Cloud");
export const CloudDrizzle = /* @__PURE__ */ ajustar(I.CloudDrizzleIcon, "CloudDrizzle");
export const CloudFog = /* @__PURE__ */ ajustar(I.CloudFogIcon, "CloudFog");
export const CloudLightning = /* @__PURE__ */ ajustar(I.CloudLightningIcon, "CloudLightning");
export const CloudRain = /* @__PURE__ */ ajustar(I.CloudRainIcon, "CloudRain");
export const CloudSnow = /* @__PURE__ */ ajustar(I.CloudSnowIcon, "CloudSnow");
export const Code = /* @__PURE__ */ ajustar(I.CodeIcon, "Code");
export const Compass = /* @__PURE__ */ ajustar(I.CompassIcon, "Compass");
export const CreditCard = /* @__PURE__ */ ajustar(I.CreditCardIcon, "CreditCard");
export const DatabaseBackup = /* @__PURE__ */ ajustar(I.DatabaseBackupIcon, "DatabaseBackup");
export const Download = /* @__PURE__ */ ajustar(I.DownloadIcon, "Download");
export const ExternalLink = /* @__PURE__ */ ajustar(I.ExternalLinkIcon, "ExternalLink");
export const Eye = /* @__PURE__ */ ajustar(I.EyeIcon, "Eye");
export const EyeOff = /* @__PURE__ */ ajustar(I.EyeOffIcon, "EyeOff");
export const FileText = /* @__PURE__ */ ajustar(I.FileTextIcon, "FileText");
export const Flame = /* @__PURE__ */ ajustar(I.FlameIcon, "Flame");
export const FolderOpen = /* @__PURE__ */ ajustar(I.FolderOpenIcon, "FolderOpen");
export const GraduationCap = /* @__PURE__ */ ajustar(I.GraduationCapIcon, "GraduationCap");
export const GripVertical = /* @__PURE__ */ ajustar(I.GripVerticalIcon, "GripVertical");
export const HandCoins = /* @__PURE__ */ ajustar(I.HandCoinsIcon, "HandCoins");
export const Heading1 = /* @__PURE__ */ ajustar(I.Heading1Icon, "Heading1");
export const Heading2 = /* @__PURE__ */ ajustar(I.Heading2Icon, "Heading2");
export const Heading3 = /* @__PURE__ */ ajustar(I.Heading3Icon, "Heading3");
export const Hourglass = /* @__PURE__ */ ajustar(I.HourglassIcon, "Hourglass");
export const Image = /* @__PURE__ */ ajustar(I.ImageIcon, "Image");
export const ImagePlus = /* @__PURE__ */ ajustar(I.ImagePlusIcon, "ImagePlus");
export const Info = /* @__PURE__ */ ajustar(I.InfoIcon, "Info");
export const Italic = /* @__PURE__ */ ajustar(I.ItalicIcon, "Italic");
export const KeyRound = /* @__PURE__ */ ajustar(I.KeyIcon, "KeyRound");
export const Layers = /* @__PURE__ */ ajustar(I.LayersIcon, "Layers");
export const LayoutTemplate = /* @__PURE__ */ ajustar(I.LayoutTemplateIcon, "LayoutTemplate");
export const Library = /* @__PURE__ */ ajustar(I.LibraryIcon, "Library");
export const Lightbulb = /* @__PURE__ */ ajustar(I.LightbulbIcon, "Lightbulb");
export const Link2 = /* @__PURE__ */ ajustar(I.LinkIcon, "Link2");
export const List = /* @__PURE__ */ ajustar(I.ListIcon, "List");
export const ListChecks = /* @__PURE__ */ ajustar(I.ListChecksIcon, "ListChecks");
export const ListOrdered = /* @__PURE__ */ ajustar(I.ListOrderedIcon, "ListOrdered");
export const ListPlus = /* @__PURE__ */ ajustar(I.ListPlusIcon, "ListPlus");
export const ListTodo = /* @__PURE__ */ ajustar(I.ListTodoIcon, "ListTodo");
export const ListVideo = /* @__PURE__ */ ajustar(I.ListVideoIcon, "ListVideo");
export const Loader2 = /* @__PURE__ */ ajustar(I.LoaderIcon, "Loader2");
export const LogOut = /* @__PURE__ */ ajustar(I.LogOutIcon, "LogOut");
export const Mail = /* @__PURE__ */ ajustar(I.MailIcon, "Mail");
export const MapPin = /* @__PURE__ */ ajustar(I.MapPinIcon, "MapPin");
export const Minus = /* @__PURE__ */ ajustar(I.MinusIcon, "Minus");
export const Monitor = /* @__PURE__ */ ajustar(I.MonitorIcon, "Monitor");
export const Moon = /* @__PURE__ */ ajustar(I.MoonIcon, "Moon");
export const MoreVertical = /* @__PURE__ */ ajustar(I.MoreVerticalIcon, "MoreVertical");
export const PartyPopper = /* @__PURE__ */ ajustar(I.PartyPopperIcon, "PartyPopper");
export const Pencil = /* @__PURE__ */ ajustar(I.PencilIcon, "Pencil");
export const Pin = /* @__PURE__ */ ajustar(I.PinIcon, "Pin");
export const PinOff = /* @__PURE__ */ ajustar(I.PinOffIcon, "PinOff");
export const Play = /* @__PURE__ */ ajustar(I.PlayIcon, "Play");
export const Plus = /* @__PURE__ */ ajustar(I.PlusIcon, "Plus");
export const Power = /* @__PURE__ */ ajustar(I.PowerIcon, "Power");
export const Quote = /* @__PURE__ */ ajustar(I.QuoteIcon, "Quote");
export const Receipt = /* @__PURE__ */ ajustar(I.ReceiptIcon, "Receipt");
export const RefreshCw = /* @__PURE__ */ ajustar(I.RefreshCwIcon, "RefreshCw");
export const Repeat2 = /* @__PURE__ */ ajustar(I.RepeatIcon, "Repeat2");
export const RotateCcw = /* @__PURE__ */ ajustar(I.RotateCcwIcon, "RotateCcw");
export const RotateCw = /* @__PURE__ */ ajustar(I.RotateCwIcon, "RotateCw");
export const Search = /* @__PURE__ */ ajustar(I.SearchIcon, "Search");
export const Send = /* @__PURE__ */ ajustar(I.SendIcon, "Send");
export const ShieldCheck = /* @__PURE__ */ ajustar(I.ShieldCheckIcon, "ShieldCheck");
export const ShieldOff = /* @__PURE__ */ ajustar(I.ShieldOffIcon, "ShieldOff");
export const SlidersHorizontal = /* @__PURE__ */ ajustar(I.SlidersIcon, "SlidersHorizontal");
export const Sparkles = /* @__PURE__ */ ajustar(I.SparklesIcon, "Sparkles");
export const SpellCheck2 = /* @__PURE__ */ ajustar(I.SpellCheckIcon, "SpellCheck2");
export const Star = /* @__PURE__ */ ajustar(I.StarIcon, "Star");
export const StickyNote = /* @__PURE__ */ ajustar(I.StickyNoteIcon, "StickyNote");
export const Strikethrough = /* @__PURE__ */ ajustar(I.StrikethroughIcon, "Strikethrough");
export const Sun = /* @__PURE__ */ ajustar(I.SunIcon, "Sun");
export const SunDim = /* @__PURE__ */ ajustar(I.SunDimIcon, "SunDim");
export const Tag = /* @__PURE__ */ ajustar(I.TagIcon, "Tag");
export const Target = /* @__PURE__ */ ajustar(I.TargetIcon, "Target");
export const Trash2 = /* @__PURE__ */ ajustar(I.TrashIcon, "Trash2");
export const Tv = /* @__PURE__ */ ajustar(I.TvIcon, "Tv");
export const Type = /* @__PURE__ */ ajustar(I.TypeIcon, "Type");
export const User = /* @__PURE__ */ ajustar(I.UserIcon, "User");
export const Users = /* @__PURE__ */ ajustar(I.UsersIcon, "Users");
export const Wallet = /* @__PURE__ */ ajustar(I.WalletIcon, "Wallet");
export const X = /* @__PURE__ */ ajustar(I.XIcon, "X");
export const Youtube = /* @__PURE__ */ ajustar(I.VideoIcon, "Youtube");
export const Zap = /* @__PURE__ */ ajustar(I.ZapIcon, "Zap");
